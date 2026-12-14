import assert from 'node:assert/strict'
import { chromium } from 'playwright-core'

const browser = await chromium.launch({ channel: 'msedge' })
try {
  for (const [width, columns] of [[1366, 5], [820, 3], [375, 2]]) {
    const page = await browser.newPage({ viewport: { width, height: 900 } })
    page.setDefaultTimeout(6000)
    const errors = []
    page.on('pageerror', error => errors.push(error.message))
    page.on('console', message => {
      if (message.type() === 'error') errors.push(message.text())
    })
    await page.goto(process.env.CLIENT_ORIGIN || 'http://localhost:5173/')
    await page.getByText('Showing 1–10 of 20 books').waitFor()
    assert.equal(await page.locator('.grid').evaluate(el => getComputedStyle(el).gridTemplateColumns.split(' ').length), columns)
    await page.waitForFunction(() => [...document.images].every(img => img.naturalWidth > 0))
    assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
    assert(await page.getByText('Previous').isDisabled())
    await page.getByLabel('Search books').focus()
    await page.keyboard.press('Tab')
    assert(await page.getByLabel('Category').evaluate(el => el.matches(':focus-visible')))
    await page.getByText('Next').click()
    await page.getByText('Showing 11–20 of 20 books').waitFor()
    await page.getByLabel('Format').selectOption('Paperback')
    await page.getByText('A River of Stars').waitFor()
    await page.getByLabel('Category').selectOption('Fiction')
    await page.getByLabel('Search books').fill('river')
    await page.getByText('Showing 1–1 of 1 book').waitFor()
    await page.getByLabel('Availability').selectOption('available')
    await page.getByText(/No books found/).waitFor()
    await page.getByLabel('Availability').selectOption('')
    await page.getByText('View details').click()
    await page.getByText('Out of stock').waitFor()
    assert(await page.getByRole('button', { name: 'Add to cart' }).isDisabled())
    assert.equal(await page.getByLabel('Format').inputValue(), 'Paperback')
    await page.getByLabel('Format').selectOption('Hardcover')
    await page.getByText('2 copies available').waitFor()
    assert(await page.getByRole('button', { name: 'Add to cart' }).isEnabled())
    assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
    await page.getByText('Back to catalog').click()
    await page.getByText('Showing 1–1 of 1 book').waitFor()
    assert.equal(await page.getByLabel('Format').inputValue(), 'Paperback')
    await page.getByText('Clear filters').click()
    await page.getByText('Showing 1–10 of 20 books').waitFor()
    assert.deepEqual(errors, [])
    console.log(width, 'px passed')
    await page.close()
  }
} finally {
  await browser.close()
}
