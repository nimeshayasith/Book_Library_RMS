import mongoose from 'mongoose'

export const categories = ['Fiction', 'Non-Fiction', 'Academic', 'Comics']
export const formats = ['Hardcover', 'Paperback', 'E-Book']

const edition = new mongoose.Schema({
  format: { type: String, enum: formats, required: true },
  availableCopies: { type: Number, min: 0, required: true, validate: Number.isSafeInteger },
}, { _id: false })

const bookSchema = new mongoose.Schema({
  title: { type: String, required: true },
  author: { type: String, required: true },
  description: { type: String, required: true },
  category: { type: String, enum: categories, required: true },
  coverFileId: { type: mongoose.Schema.Types.ObjectId, required: true },
  formats: {
    type: [edition],
    required: true,
    // Each format has one stock count. Duplicate names would make a stock update ambiguous.
    validate: entries => {
      const names = entries.map(entry => entry.format)
      return names.length > 0 && new Set(names).size === names.length
    },
  },
})

bookSchema.index({ title: 1, author: 1 }, { unique: true })
export const Book = mongoose.model('Book', bookSchema)
