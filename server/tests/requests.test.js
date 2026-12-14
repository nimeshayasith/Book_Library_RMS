import { randomBytes } from 'node:crypto'
import { test } from 'vitest'
import request from 'supertest'
import jwt from 'jsonwebtoken'
import { createApp } from '../src/app.js'

const secret = randomBytes(32)
const app = createApp(secret, 'http://localhost:5173')

test('session lookup supports guests and expired cookies', async () => {
  const expired = jwt.sign({ sub: '123456789012345678901234' }, secret, { expiresIn: -10 })
  await request(app).get('/api/auth/session').expect(200, { user: null })
  await request(app).get('/api/auth/session').set('Cookie', 'session=' + expired).expect(200, { user: null })
})

test('requires a valid unexpired session', async () => {
  const expired = jwt.sign({ sub: '123456789012345678901234' }, secret, { expiresIn: -10 })
  await request(app).get('/api/auth/me').expect(401)
  for (const token of ['invalid', expired]) {
    await request(app).get('/api/auth/me').set('Cookie', 'session=' + token).expect(401)
  }
})

test('a signed session with a malformed user ID is treated as signed out', async () => {
  const token = jwt.sign({ sub: 'invalid-id' }, secret, { expiresIn: 60 })
  const cookie = 'session=' + token
  await request(app).get('/api/auth/me').set('Cookie', cookie).expect(401)
  await request(app).get('/api/auth/session').set('Cookie', cookie).expect(200, { user: null })
})

test('sessions must have an expiration time', async () => {
  const token = jwt.sign({ sub: '123456789012345678901234' }, secret)
  await request(app).get('/api/auth/me').set('Cookie', 'session=' + token).expect(401)
})

test('rejects invalid input and other browser origins', async () => {
  const account = { email: 'reader@example.org', password: randomBytes(16).toString('hex') }
  await request(app).post('/api/auth/register').send({ ...account, name: ' ' }).expect(400)
  await request(app).post('/api/auth/login').send({ email: {}, password: 'short' }).expect(400)
  await request(app).post('/api/auth/logout').set('Origin', 'https://other.example').expect(403)
})

