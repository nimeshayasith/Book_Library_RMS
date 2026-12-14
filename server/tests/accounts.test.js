import { randomBytes } from 'node:crypto'
import { afterAll, beforeAll, expect, test } from 'vitest'
import request from 'supertest'
import bcrypt from 'bcrypt'
import jwt from 'jsonwebtoken'
import mongoose from 'mongoose'
import { MongoMemoryReplSet } from 'mongodb-memory-server-core'
import { createApp } from '../src/app.js'
import { User } from '../src/models/User.js'

const secret = randomBytes(32)
const app = createApp(secret, 'http://localhost:5173')
const account = { name: 'Reader', email: 'Reader@example.org', password: randomBytes(16).toString('hex') }
let replica

beforeAll(async () => {
  // Only ever connect to the disposable server created by this suite.
  replica = await MongoMemoryReplSet.create({ replSet: { count: 1 } })
  await mongoose.connect(replica.getUri('leaf_test'))
  await User.init()
}, 1800000)

afterAll(async () => {
  await mongoose.disconnect()
  await replica?.stop()
}, 30000)

test('registration hashes the password, normalizes email and rejects duplicates', async () => {
  const agent = request.agent(app)
  const result = await agent.post('/api/auth/register').send(account).expect(201)
  const user = await User.findOne().select('+passwordHash')
  expect(result.body).toEqual({ id: user.id, name: account.name, email: 'reader@example.org' })
  expect(result.headers['set-cookie'][0]).toMatch(/HttpOnly.*SameSite=Lax/)
  expect(await bcrypt.compare(account.password, user.passwordHash)).toBe(true)
  expect(await User.collection.findOne()).not.toHaveProperty('password')
  await agent.get('/api/auth/me').expect(200, result.body)
  await agent.get('/api/auth/session').expect(200, { user: result.body })
  await agent.post('/api/auth/register').send({ ...account, email: result.body.email }).expect(409)
})

test('login checks the password and logout clears the cookie', async () => {
  const agent = request.agent(app)
  const reader = { ...account, email: 'second@example.org' }
  await request(app).post('/api/auth/register').send(reader).expect(201)
  await agent.post('/api/auth/login').send({ ...reader, password: 'incorrect' }).expect(401)
  const login = await agent.post('/api/auth/login').send(reader).expect(200)
  expect(login.body).not.toHaveProperty('passwordHash')
  await agent.get('/api/auth/me').expect(200, login.body)
  await agent.post('/api/auth/logout').expect(204)
  await agent.get('/api/auth/me').expect(401)
})

test('rejects malformed and expired sessions', async () => {
  const user = await User.create({ name: 'Test', email: 'expired@example.org', passwordHash: await bcrypt.hash(account.password, 4) })
  const expired = jwt.sign({ sub: user.id }, secret, { expiresIn: -10 })
  for (const token of ['invalid', expired]) {
    await request(app).get('/api/auth/me').set('Cookie', 'session=' + token).expect(401)
  }
})
