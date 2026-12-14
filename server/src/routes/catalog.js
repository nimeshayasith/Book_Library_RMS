import { Router } from 'express'
import mongoose from 'mongoose'
import { Book, categories, formats } from '../models/Book.js'
import { covers } from '../services/covers.js'

export const catalog = Router()
const unitFee = 100

function positive(value) {
  return typeof value === 'string' && /^[1-9]\d*$/.test(value) && Number.isSafeInteger(Number(value))
}

catalog.get('/books', async (req, res) => {
  const { search = '', category, format, availability = 'all', page = '1', limit = '10' } = req.query
  if (!positive(page) || !positive(limit) || Number(limit) > 50 ||
      !Number.isSafeInteger(page * limit) || typeof search !== 'string' || search.length > 200 ||
      (category !== undefined && !categories.includes(category)) ||
      (format !== undefined && !formats.includes(format)) ||
      !['all', 'available'].includes(availability)) {
    return res.status(400).json({ message: 'Invalid catalog filters or page.' })
  }

  const filter = {}
  if (search.trim()) {
    const literal = new RegExp(search.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i')
    filter.$or = ['title', 'author', 'description'].map(key => ({ [key]: literal }))
  }
  if (category) filter.category = category
  const edition = {}
  if (format) edition.format = format
  if (availability === 'available') edition.availableCopies = { $gt: 0 }
  // Stock must belong to the requested format.
  if (Object.keys(edition).length) filter.formats = { $elemMatch: edition }

  const [items, total] = await Promise.all([
    Book.find(filter).sort({ title: 1, _id: 1 }).skip((page - 1) * limit).limit(Number(limit)).lean(),
    Book.countDocuments(filter),
  ])
  res.json({ items, total, page: Number(page), limit: Number(limit), categories, formats })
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
