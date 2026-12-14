import 'dotenv/config'
import mongoose from 'mongoose'
import { createApp } from './app.js'
import { User } from './models/User.js'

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
  await User.init()
  createApp(JWT_SECRET, CLIENT_ORIGIN).listen(port, () => console.log('API listening on port', port))
} catch {
  console.error('Database startup failed. Check MONGODB_URI and database access.')
  await mongoose.disconnect()
  process.exitCode = 1
}
