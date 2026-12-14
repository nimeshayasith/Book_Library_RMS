import 'dotenv/config'
import mongoose from 'mongoose'
import { seedBooks } from './seed.js'

try {
  await mongoose.connect(process.env.MONGODB_URI)
  console.log('Books added:', await seedBooks())
} finally {
  await mongoose.disconnect()
}
