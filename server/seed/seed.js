import express from 'express'
import multer from 'multer'
import sharp from 'sharp'
import request from 'supertest'
import { fileURLToPath } from 'node:url'
import { finished } from 'node:stream/promises'
import { covers } from '../src/services/covers.js'
import { Book } from '../src/models/Book.js'
import { books } from './books.js'

export const seedApp = express()
const upload = multer({ limits: { files: 1, fileSize: 512 * 1024 } })

seedApp.post('/cover', upload.single('cover'), async (req, res) => {
  const file = req.file
  if (!file || !['image/jpeg', 'image/png'].includes(file.mimetype)) return res.sendStatus(400)
  try {
    const image = sharp(file.buffer, { limitInputPixels: 4000000 })
    const info = await image.metadata()
    if ('image/' + info.format !== file.mimetype) return res.sendStatus(400)
    await image.raw().toBuffer()
  } catch {
    return res.sendStatus(400)
  }
  const stream = covers().openUploadStream(file.originalname, { metadata: { type: file.mimetype } })
  stream.end(file.buffer)
  await finished(stream)
  res.status(201).json({ id: stream.id })
})

seedApp.use((err, req, res, next) => res.sendStatus(err instanceof multer.MulterError ? 400 : 500))

export function coverPath(book) {
  const slug = book.title.toLowerCase().replaceAll(' ', '-')
  return fileURLToPath(new URL('./covers/' + slug + '.jpg', import.meta.url))
}

export async function seedBooks() {
  await Book.init()
  let added = 0
  for (const book of books) {
    if (await Book.exists({ title: book.title, author: book.author })) continue
    const { body } = await request(seedApp).post('/cover').attach('cover', coverPath(book)).expect(201)
    const record = new Book({ ...book, coverFileId: body.id })
    try {
      await record.save()
      added++
    } catch (error) {
      await covers().delete(record.coverFileId)
      throw error
    }
  }
  return added
}
