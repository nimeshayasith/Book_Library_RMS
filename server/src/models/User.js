import mongoose from 'mongoose'
import { formats } from './Book.js'

const cartLine = new mongoose.Schema({
  bookId: { type: mongoose.Schema.Types.ObjectId, ref: 'Book', required: true },
  format: { type: String, enum: formats, required: true },
  quantity: { type: Number, min: 1, validate: Number.isSafeInteger, required: true },
}, { _id: false })

const userSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true, maxlength: 100 },
  email: { type: String, required: true, unique: true, lowercase: true, trim: true },
  passwordHash: { type: String, required: true, select: false },
  cart: { type: [cartLine], default: [] },
  lastGuestCart: String, // ID of the most recent guest cart merged into this account.
})

export const User = mongoose.model('User', userSchema)
