import 'dotenv/config'
import mongoose from 'mongoose'
import { createApp } from './app.js'
import { User } from './models/User.js'
import { Order } from './models/Order.js'
import { smtpSender } from './services/receipt.js'

const { MONGODB_URI, JWT_SECRET, CLIENT_ORIGIN = 'http://localhost:5173' } = process.env
const port = Number(process.env.PORT || 5000)

if (!Number.isInteger(port) || port < 1 || port > 65535) throw Error('Invalid PORT')
if (!MONGODB_URI) throw Error('Set MONGODB_URI')
if (!JWT_SECRET || JWT_SECRET.trim().length < 32) throw Error('Use at least 32 characters for JWT_SECRET')
if (!/^https?:\/\//.test(CLIENT_ORIGIN) || new URL(CLIENT_ORIGIN).origin !== CLIENT_ORIGIN) {
  throw Error('Set CLIENT_ORIGIN to an HTTP or HTTPS origin without a trailing slash')
}

try {
  await mongoose.connect(MONGODB_URI, { serverSelectionTimeoutMS: 5000 })
  // Wait for the unique email index and the order collection before accepting requests.
  await Promise.all([User.init(), Order.init()])
  const send = smtpSender()
  if (!send) console.warn('SMTP is not configured. Rental receipts cannot be sent.')
  createApp(JWT_SECRET, CLIENT_ORIGIN, send).listen(port, () => console.log('API listening on port', port))
} catch {
  console.error('Database startup failed. Check MONGODB_URI and database access.')
  await mongoose.disconnect()
  process.exitCode = 1
}
