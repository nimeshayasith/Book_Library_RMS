import { beforeAll, afterAll, expect, test } from 'vitest'
import { readFile } from 'node:fs/promises'
import mongoose from 'mongoose'
import { MongoMemoryReplSet } from 'mongodb-memory-server-core'
import request from 'supertest'
import { createApp } from '../src/app.js'
import { Book } from '../src/models/Book.js'
import { covers } from '../src/services/covers.js'
import { books } from '../seed/books.js'
import { seedBooks, seedApp, coverPath } from '../seed/seed.js'

const api = request(createApp('test', 'http://localhost:5173'))
let replica

beforeAll(async () => {
  replica = await MongoMemoryReplSet.create({ replSet: { count: 1 } })
  await mongoose.connect(replica.getUri('catalog_test'))
  expect(await seedBooks()).toBe(books.length)
}, 1800000)

afterAll(async () => {
  await mongoose.disconnect()
  await replica?.stop()
}, 30000)

test('repeat seed keeps the same books and cover bytes', async () => {
  expect(await seedBooks()).toBe(0)
  expect((await Book.distinct('title')).length).toBeGreaterThanOrEqual(20)
  expect(await Book.countDocuments()).toBe(books.length)
  expect(await covers().find().toArray()).toHaveLength(books.length)
  for (const book of await Book.find()) {
    const image = await api.get('/api/covers/' + book.coverFileId).expect(200).expect('Content-Type', /jpeg/)
    expect(image.body.equals(await readFile(coverPath(book)))).toBe(true)
  }
}, 30000)

test('invalid uploads and missing resources', async () => {
  await request(seedApp).post('/cover').attach('cover', Buffer.from('bad'), 'bad.png').expect(400)
  await api.post('/cover').expect(404)
  for (const path of ['/api/covers/', '/api/books/']) {
    await api.get(path + 'invalid').expect(400)
    await api.get(path + new mongoose.Types.ObjectId()).expect(404)
  }
})

async function list(query = {}) {
  const response = await api.get('/api/books').query(query).expect(200)
  return response.body
}

test('literal search across title, author and description and format-specific stock', async () => {
  for (const search of ['RIVER', 'Mira Sen', 'ferryman']) {
    const { items, total } = await list({ search })
    expect(total).toBe(1)
    expect(items[0].title).toBe('A River of Stars')
  }
  expect((await list({ search: '.*' })).total).toBe(0)
  const query = { search: 'river', category: 'Fiction', availability: 'available' }
  expect((await list(query)).total).toBe(1)
  expect((await list({ ...query, format: 'Paperback' })).total).toBe(0)
  expect((await list({ ...query, format: 'Hardcover' })).total).toBe(1)
  expect((await list({ ...query, category: 'Comics' })).total).toBe(0)
})

test('stable pagination, filtered totals, validation and detail', async () => {
  const first = await list()
  const second = await list({ page: 2 })
  expect(first.items).toHaveLength(10)
  const titles = [...first.items, ...second.items].map(item => item.title)
  expect(titles).toEqual(books.map(book => book.title).sort())
  expect((await list({ category: 'Academic', limit: 1 })).total).toBe(4)
  const detail = await api.get('/api/books/' + first.items[0]._id).expect(200)
  expect(detail.body).toMatchObject({ ...first.items[0], unitFee: 100 })
  for (const query of ['page=0', 'page=1.5', 'limit=51', 'limit=-2', 'category=bad', 'format=bad', 'availability=no']) {
    await api.get('/api/books?' + query).expect(400)
  }
})
