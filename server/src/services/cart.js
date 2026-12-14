import mongoose from 'mongoose'
import { Book, formats } from '../models/Book.js'

// An empty array clears the cart. Null signals that the entire replacement is invalid.
export function normalizeCart(items) {
  if (!Array.isArray(items)) return null
  const lines = new Map()
  for (const item of items) {
    const { bookId, format, quantity } = item ?? {}
    if (typeof bookId !== 'string' || !mongoose.isObjectIdOrHexString(bookId)) return null
    if (!formats.includes(format)) return null
    if (!Number.isSafeInteger(quantity) || quantity < 1) return null

    // Combine duplicates before checking stock. Two lines for the same paperback
    // can each fit the available stock while their combined quantity exceeds it.
    const id = bookId.toLowerCase()
    const key = JSON.stringify([id, format])
    const combined = (lines.get(key)?.quantity ?? 0) + quantity
    if (!Number.isSafeInteger(combined)) return null
    lines.set(key, { bookId: id, format, quantity: combined })
  }
  return [...lines.values()]
}

export async function checkStock(items) {
  // Check all lines with one query. Saving a cart does not reserve any copies.
  const ids = items.map(item => item.bookId)
  const books = await Book.find({ _id: { $in: ids } }).select('title formats')
  const byId = new Map(books.map(book => [book.id, book]))
  for (const { bookId, format, quantity } of items) {
    const book = byId.get(bookId)
    const edition = book?.formats.find(entry => entry.format === format)
    if (!edition) return { status: 400, message: 'Unknown book or unsupported format.' }
    if (quantity > edition.availableCopies) {
      const message = `${book.title} (${format}) has ${edition.availableCopies} available.`
      return { status: 409, message }
    }
  }
}
