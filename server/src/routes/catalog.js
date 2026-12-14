import { Router } from 'express'
import mongoose from 'mongoose'
import { Book, categories, formats } from '../models/Book.js'
import { covers } from '../services/covers.js'
import { unitFee } from '../services/rental.js'

export const catalog = Router()

function positiveInteger(value) {
  if (typeof value !== 'string' || !/^[1-9]\d*$/.test(value)) return null
  const number = Number(value)
  return Number.isSafeInteger(number) ? number : null
}

function buildBookFilter({ search = '', category, format, availability = 'all' }) {
  if (typeof search !== 'string' || search.length > 200) return null
  if (category !== undefined && !categories.includes(category)) return null
  if (format !== undefined && !formats.includes(format)) return null
  if (!['all', 'available'].includes(availability)) return null

  // Search any text field, then apply every selected filter to the matching books.
  const filter = {}
  if (search.trim()) {
    // Escape regex characters so a search for ".*" means those two characters.
    const literal = new RegExp(search.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i')
    filter.$or = ['title', 'author', 'description'].map(key => ({ [key]: literal }))
  }
  if (category) filter.category = category
  const edition = {}
  if (format) edition.format = format
  if (availability === 'available') edition.availableCopies = { $gt: 0 }
  // $elemMatch prevents a stocked hardcover from satisfying "available paperback".
  if (Object.keys(edition).length) filter.formats = { $elemMatch: edition }
  return filter
}

catalog.get('/books', async (req, res) => {
  const page = positiveInteger(req.query.page ?? '1')
  const limit = positiveInteger(req.query.limit ?? '10')
  const filter = buildBookFilter(req.query)
  if (!filter || !page || !limit || limit > 50 || !Number.isSafeInteger(page * limit)) {
    return res.status(400).json({ message: 'Invalid catalog filters or page.' })
  }

  // Break title ties by ID so equal titles keep their order across pages.
  const offset = (page - 1) * limit
  const [items, total] = await Promise.all([
    Book.find(filter).sort({ title: 1, _id: 1 }).skip(offset).limit(limit).lean(),
    Book.countDocuments(filter),
  ])
  res.json({ items, total, page, limit, categories, formats })
})

catalog.get('/books/:id', async (req, res) => {
  const { id } = req.params
  if (!mongoose.isObjectIdOrHexString(id)) return res.status(400).json({ message: 'Invalid book ID.' })
  const book = await Book.findById(id).lean()
  if (!book) return res.status(404).json({ message: 'Book not found.' })
  res.json({ ...book, unitFee })
})

catalog.get('/covers/:id', async (req, res) => {
  if (!mongoose.isObjectIdOrHexString(req.params.id)) return res.status(400).json({ message: 'Invalid cover ID.' })
  const id = new mongoose.Types.ObjectId(req.params.id)
  const bucket = covers()
  const file = await bucket.find({ _id: id }).next()
  if (!file) return res.status(404).json({ message: 'Cover not found.' })
  res.type(file.metadata.type).set('Cache-Control', 'public, max-age=86400')
  bucket.openDownloadStream(id).on('error', () => res.destroy()).pipe(res)
})
