import { randomBytes, randomUUID } from 'node:crypto'
import { beforeAll, expect, test } from 'vitest'
import request from 'supertest'
import mongoose from 'mongoose'
import { useTestDatabase } from './database.js'
import { createApp } from '../src/app.js'
import { Book } from '../src/models/Book.js'
import { User } from '../src/models/User.js'
import { Order } from '../src/models/Order.js'
import { dateLabels } from '../src/services/rental.js'

const messages = []
const app = createApp(randomBytes(32), 'http://localhost:5173', async message => {
  if (message.to.startsWith('fail-')) throw Error('SMTP offline')
  messages.push(message)
  return { accepted: [message.to] }
})

useTestDatabase('orders_test')

beforeAll(async () => {
  await Promise.all([Book.init(), User.init(), Order.init()])
}, 30000)

async function reader(prefix = 'reader') {
  const agent = request.agent(app)
  const email = prefix + '-' + randomUUID() + '@example.org'
  const { body } = await agent.post('/api/auth/register').send({
    email, name: 'Reader', password: randomBytes(16).toString('hex'),
  }).expect(201)
  return { agent, email, id: body.id }
}

async function book(copies) {
  return Book.create({
    title: 'Book ' + randomUUID(), author: 'Author', description: 'Novel', category: 'Fiction',
    coverFileId: new mongoose.Types.ObjectId(),
    formats: [{ format: 'Paperback', availableCopies: copies }, { format: 'Hardcover', availableCopies: 3 }],
  })
}

function line(book, quantity = 1) {
  return { bookId: book.id, format: 'Paperback', quantity }
}

async function stock(book) {
  return (await Book.findById(book.id)).formats.map(entry => entry.availableCopies)
}

test('charges the saved cart once, snapshots the order and emails the owner', async () => {
  const { agent, email, id } = await reader()
  const other = await reader()
  const first = await book(4)
  const second = await book(1)
  await request(app).post('/api/orders').expect(401)
  await agent.put('/api/cart').send({ items: [line(first, 2), line(second)] }).expect(200)
  const { body } = await agent.post('/api/orders').send({ totalFee: 1, userId: other.id, items: [] }).expect(201)
  const saved = await Order.findById(body._id)
  expect(saved.userId.toString()).toBe(id)
  expect(saved.totalFee).toBe(300)
  expect(saved.dueDate - saved.orderDate).toBe(14 * 86400000)
  expect(saved.items.map(item => item.title)).toEqual([first.title, second.title])
  expect(saved.emailStatus).toBe('accepted')
  expect(await stock(first)).toEqual([2, 3])
  expect(await stock(second)).toEqual([0, 3])
  expect((await agent.get('/api/cart')).body.items).toEqual([])
  await agent.post('/api/orders').expect(400)
  expect(await Order.countDocuments({ userId: id })).toBe(1)
  await Book.updateOne({ _id: first.id }, { title: 'Changed' })
  await agent.get('/api/orders/' + body._id).expect(200, body)
  await other.agent.get('/api/orders/' + body._id).expect(404)
  await request(app).get('/api/orders/' + body._id).expect(401)
  const sent = messages.filter(message => message.to === email)
  expect(sent).toHaveLength(1)
  expect(sent[0].text.split('\n')).toEqual([
    'Leaf Library rental receipt', 'Order ID: ' + saved.id,
    first.title + ' (Paperback) x 2', second.title + ' (Paperback) x 1',
    'Total rental fee: LKR 300', 'Rental date: ' + body.dates.rented, 'Due date: ' + body.dates.due,
  ])
  expect(dateLabels({ orderDate: new Date('2026-12-14T19:00Z'), dueDate: new Date('2026-12-28T19:00Z') }))
    .toEqual({ rented: '15 Dec 2026', due: '29 Dec 2026' })
}, 15000)

test('renting two formats of one title updates each stock count independently', async () => {
  const { agent } = await reader()
  const title = await book(4)
  const paperback = line(title, 2)
  const hardcover = { ...line(title), format: 'Hardcover' }
  await agent.put('/api/cart').send({ items: [paperback, hardcover] }).expect(200)

  const { body } = await agent.post('/api/orders').expect(201)
  expect(body.items).toMatchObject([paperback, hardcover])
  expect(body.totalFee).toBe(300)
  expect(await stock(title)).toEqual([2, 2])
})

test('a second-line conflict rolls back the first decrement and keeps the cart', async () => {
  const { agent, id, email } = await reader()
  const first = await book(3)
  const second = await book(1)
  const items = [line(first), line(second)]
  await agent.put('/api/cart').send({ items }).expect(200)
  await Book.updateOne({ _id: second.id }, { $set: { 'formats.0.availableCopies': 0 } })
  const { body } = await agent.post('/api/orders').expect(409)
  expect(body.message).toContain(second.title)
  expect(await stock(first)).toEqual([3, 3])
  await agent.get('/api/cart').expect(200, { items })
  expect(await Order.countDocuments({ userId: id })).toBe(0)
  expect(messages.some(message => message.to === email)).toBe(false)
})

test('only one reader wins the last copy', async () => {
  const last = await book(1)
  const readers = await Promise.all([reader(), reader()])
  for (const { agent } of readers) await agent.put('/api/cart').send({ items: [line(last)] }).expect(200)
  const results = await Promise.all(readers.map(({ agent }) => agent.post('/api/orders')))
  expect(results.map(result => result.status).sort()).toEqual([201, 409])
  expect(await Order.countDocuments({ 'items.bookId': last.id })).toBe(1)
  expect(await stock(last)).toEqual([0, 3])
}, 15000)

test('SMTP failure and concurrent confirmation leave one saved order', async () => {
  const { agent, id } = await reader('fail')
  const item = await book(3)
  await agent.put('/api/cart').send({ items: [line(item)] }).expect(200)
  const results = await Promise.all([agent.post('/api/orders'), agent.post('/api/orders')])
  expect(results.map(result => result.status).sort()).toEqual([201, 400])
  const order = results.find(result => result.status === 201).body
  expect(order.emailStatus).toBe('failed')
  await agent.get('/api/orders/' + order._id).expect(200, order)
  expect(await Order.countDocuments({ userId: id })).toBe(1)
  expect(await stock(item)).toEqual([2, 3])
}, 15000)
