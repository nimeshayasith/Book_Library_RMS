import mongoose from 'mongoose'
import { formats } from './Book.js'

// Store the title and fee charged at checkout so later catalog edits cannot change a receipt.
const item = new mongoose.Schema({
  bookId: { type: mongoose.Schema.Types.ObjectId, required: true, ref: 'Book' },
  title: { type: String, required: true },
  format: { type: String, required: true, enum: formats },
  quantity: { type: Number, required: true, min: 1, validate: Number.isSafeInteger },
  unitFee: { type: Number, required: true, min: 0, validate: Number.isSafeInteger },
}, { _id: false })

export const Order = mongoose.model('Order', new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, required: true, ref: 'User' },
  items: { type: [item], required: true, validate: entries => entries.length > 0 },
  totalFee: { type: Number, required: true, min: 0, validate: Number.isSafeInteger },
  orderDate: { type: Date, required: true },
  dueDate: { type: Date, required: true },
  emailStatus: { type: String, enum: ['unknown', 'failed', 'accepted'], default: 'unknown' },
}))
