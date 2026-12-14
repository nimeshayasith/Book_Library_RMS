import assert from 'node:assert/strict'
import { randomBytes } from 'node:crypto'
import { fileURLToPath } from 'node:url'
import { once } from 'node:events'
import express from 'express'
import { chromium } from 'playwright-core'
import mongoose from 'mongoose'
import { MongoMemoryReplSet } from 'mongodb-memory-server-core'
import { createApp } from '../src/app.js'
import { seedBooks } from '../seed/seed.js'
import { Order } from '../src/models/Order.js'
import { Book } from '../src/models/Book.js'

const replica = await MongoMemoryReplSet.create({ replSet: { count: 1 } })
const site = express()
const server = site.listen(0, '127.0.0.1')
await once(server, 'listening')
const origin = 'http://127.0.0.1:' + server.address().port
const dist = fileURLToPath(new URL('../../client/dist/', import.meta.url))
let browser
try {
  await mongoose.connect(replica.getUri('cart_browser_test'))
  await seedBooks()
  site.use(express.static(dist))
  site.use((req, res, next) => req.path.startsWith('/api/') ? next() : res.sendFile('index.html', { root: dist }))
  site.use(createApp(randomBytes(32), origin))
  browser = await chromium.launch({ channel: 'msedge' })
  for (const width of [1366, 375]) {
    const page = await browser.newPage({ viewport: { width, height: 850 } })
    page.setDefaultTimeout(6000)
    const errors = []
    page.on('pageerror', err => errors.push(err.message))
    page.on('console', message => {
      // These two HTTP errors are deliberately exercised below.
      if (message.type() === 'error' && !/Failed to load resource:.*(409|503)/.test(message.text())) {
        errors.push(message.text())
      }
    })
    const email = width + '@example.org'
    const password = randomBytes(16).toString('hex')
    const text = value => page.getByText(value, { exact: true })
    const button = name => page.getByRole('button', { name, exact: true })
    async function add() {
      await page.goto(origin)
      await page.getByRole('link', { name: 'View details for After the Rain' }).click()
      await button('Add to cart').click()
      await text('Total LKR 100').waitFor()
    }
    async function login(register = false) {
      await button('Proceed to checkout').click()
      if (register) {
        await text('Create an account').click()
        await page.getByLabel('Name').fill('Reader')
      }
      await page.getByLabel('Email').fill(email)
      await page.getByLabel('Password').fill(password)
      await button(register ? 'Create account' : 'Log in').click()
    }
    await add()
    await page.reload()
    await text('Total LKR 100').waitFor()
    await login(true)
    await text('Edit cart').waitFor()
    await button('Log out').click()
    await text('Rental cart (0)').click()
    await text('Your cart is empty.').waitFor()
    await add()
    await button('Increase After the Rain Paperback').click()
    await text('Total LKR 200').waitFor()
    let fail = true
    await page.route('**/api/cart', async route => {
      if (route.request().method() !== 'PUT' || !fail) return route.continue()
      fail = false
      await route.fetch()
      await route.fulfill({ status: 503, json: { message: 'Simulated lost response' } })
    })
    await login()
    await button('Retry save').waitFor()
    assert(await button('Proceed to checkout').isDisabled())
    assert(await page.evaluate(() => !!localStorage.getItem('leaf.guestCart')))
    await button('Retry save').click()
    await page.waitForFunction(() => !localStorage.getItem('leaf.guestCart'))
    await page.reload()
    await text('Total LKR 300').waitFor()
    assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
    await button('Log out').click()
    await text('Your cart is empty.').waitFor()
    await add()
    await button('Increase After the Rain Paperback').click()
    await login()
    await text('4 available. Reduce quantity or remove.').waitFor()
    await button('Retry save').waitFor()
    assert(await button('Proceed to checkout').isDisabled())
    await button('Decrease After the Rain Paperback').click()
    await text('Total LKR 400').waitFor()
    await button('Remove').click()
    await text('Your cart is empty.').waitFor()
    assert(await button('Proceed to checkout').isDisabled())
    await button('Log out').click()
    await text('Log in').waitFor()
    await page.goto(origin)
    await page.getByRole('link', { name: 'View details for City of Kites' }).click()
    await button('Add to cart').click()
    await login()
    await button('Confirm rental').waitFor()
    const title = 'City of Kites'
    const original = await Book.findOneAndUpdate({ title }, { $set: { 'formats.0.availableCopies': 0 } })
    await button('Confirm rental').click()
    await page.getByRole('alert').filter({ hasText: title }).waitFor()
    assert(await button('Confirm rental').isDisabled())
    await text('Edit cart').click()
    await text('0 available. Reduce quantity or remove.').waitFor()
    await Book.updateOne({ title }, { $set: { 'formats.0.availableCopies': original.formats[0].availableCopies } })
    await page.reload()
    await button('Proceed to checkout').click()
    await button('Confirm rental').click()
    await text('Rental confirmed').waitFor()
    assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
    const orderId = page.url().split('/').pop()
    const order = await Order.findById(orderId)
    assert.equal(order.totalFee, 100)
    assert.equal(order.emailStatus, 'failed')
    await text('Rental cart (0)').waitFor()
    await page.reload()
    await text(orderId).waitFor()
    await text('City of Kites').waitFor()
    await page.getByRole('alert').filter({ hasText: 'receipt' }).waitFor()
    assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
    await text('Back to catalog').click()
    await text('Book catalog').waitFor()
    await page.getByRole('link', { name: 'View details for After the Rain' }).waitFor()
    // Exercise a failed catalog request without changing the seed records.
    await page.route('**/api/books?search=retry', route =>
      route.fulfill({ status: 503, json: { message: 'Catalog temporarily unavailable' } }), { times: 1 })
    await page.getByLabel('Search books').fill('retry')
    await page.getByRole('alert').filter({ hasText: 'temporarily unavailable' }).waitFor()
    await button('Retry').click()
    await page.getByText(/No books found/).waitFor()
    const longTitle = 'The Illustrated Guide to the Gardens and Hidden Courtyards of the Old City'
    await page.route('**/api/books*', async route => {
      const response = await route.fetch()
      const catalog = await response.json()
      catalog.items[0].title = longTitle
      await route.fulfill({ response, json: catalog })
    }, { times: 1 })
    await button('Clear filters').click()
    await text(longTitle).waitFor()
    const actions = page.locator('.card .outline')
    const first = await actions.nth(0).boundingBox()
    const second = await actions.nth(1).boundingBox()
    assert.equal(first.y, second.y)
    assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
    assert.deepEqual(errors, [])
    console.log(width, 'px cart and checkout passed')
    await page.close()
  }
} finally {
  await browser?.close()
  server.close()
  await mongoose.disconnect()
  await replica.stop()
}
