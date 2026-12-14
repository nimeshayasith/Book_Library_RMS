import { randomBytes, randomUUID } from 'node:crypto'
import { beforeAll, expect, test } from 'vitest'
import request from 'supertest'
import mongoose from 'mongoose'
import { useTestDatabase } from './database.js'
import { createApp } from '../src/app.js'
import { Book } from '../src/models/Book.js'
import { mergeCartLines } from '../../client/src/context/cartLines.js'

const app = createApp(randomBytes(32), 'http://localhost:5173')
const alice = request.agent(app)
const bob = request.agent(app)
const account = { name: 'Alice', email: 'alice@example.org', password: randomBytes(16).toString('hex') }
const bookId = new mongoose.Types.ObjectId().toString()
const paperback = { bookId, format: 'Paperback', quantity: 1 }
const hardcover = { bookId, format: 'Hardcover', quantity: 1 }

useTestDatabase('cart_test')

beforeAll(async () => {
  await Book.create({ _id: bookId, title: 'Test', author: 'Reader', description: 'Test book',
    category: 'Fiction', coverFileId: new mongoose.Types.ObjectId(),
    formats: [{ format: 'Paperback', availableCopies: 3 }, { format: 'Hardcover', availableCopies: 1 }] })
  await alice.post('/api/auth/register').send(account).expect(201)
  await bob.post('/api/auth/register').send({ ...account, email: 'bob@example.org' }).expect(201)
}, 30000)

test('merges by ID and format, retries replacements and isolates users', async () => {
  const items = mergeCartLines([paperback], [{ ...paperback, quantity: 2 }, hardcover])
  expect(items).toEqual([{ ...paperback, quantity: 3 }, hardcover])
  const replacement = { items, guestCart: randomUUID() }
  await alice.put('/api/cart').send(replacement).expect(200)
  await alice.put('/api/cart').send(replacement).expect(200)
  await alice.post('/api/auth/logout').expect(204)
  await alice.get('/api/cart').expect(401)
  await alice.post('/api/auth/login').send(account).expect(200)
  await alice.get('/api/cart').expect(200, { items, lastGuestCart: replacement.guestCart })
  await bob.put('/api/cart').send({ items: [paperback] }).expect(200)
  await bob.get('/api/cart').expect(200, { items: [paperback] })
  await alice.get('/api/cart').expect(200, { items, lastGuestCart: replacement.guestCart })
  await alice.put('/api/cart').send({ items: [hardcover] }).expect(200)
  await alice.put('/api/cart').send({ items: [] }).expect(200)
  expect((await alice.get('/api/cart')).body.items).toEqual([])
})

test('rejects a malformed guest merge ID', async () => {
  await bob.put('/api/cart').send({ items: [paperback], guestCart: '-'.repeat(36) }).expect(400)
})

test('rejects invalid replacements without changing the saved cart or stock', async () => {
  await request(app).put('/api/cart').send({ items: [] }).expect(401)
  await bob.put('/api/cart').send({ items: [paperback] }).expect(200)
  for (const quantity of [0, -1, 1.5, '1', null, Number.MAX_SAFE_INTEGER + 1]) {
    await bob.put('/api/cart').send({ items: [{ ...paperback, quantity }] }).expect(400)
  }
  for (const item of [null, { ...paperback, format: 'E-Book' }, { ...paperback, bookId: new mongoose.Types.ObjectId() }]) {
    await bob.put('/api/cart').send({ items: [item] }).expect(400)
  }
  await bob.put('/api/cart').send({ items: [hardcover, hardcover] }).expect(409)
  await bob.get('/api/cart').expect(200, { items: [paperback] })
  expect((await Book.findById(bookId)).formats[0].availableCopies).toBe(3)
})
