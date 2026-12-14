import express from 'express'
import multer from 'multer'
import sharp from 'sharp'
import request from 'supertest'
import { fileURLToPath } from 'node:url'
import { finished } from 'node:stream/promises'
import { covers } from '../src/services/covers.js'
import { Book } from '../src/models/Book.js'
import { books } from './books.js'

// Only the local seed script uses this app. The public API never mounts the upload route.
export const seedApp = express()
const upload = multer({ limits: { files: 1, fileSize: 512 * 1024 } })

seedApp.post('/cover', upload.single('cover'), async (req, res) => {
  const file = req.file
  if (!file || !['image/jpeg', 'image/png'].includes(file.mimetype)) return res.sendStatus(400)
  try {
    const image = sharp(file.buffer, { limitInputPixels: 4000000 })
    const info = await image.metadata()
    if ('image/' + info.format !== file.mimetype) return res.sendStatus(400)
    // Decoding the pixels also catches truncated files with a valid image header.
    await image.raw().toBuffer()
  } catch {
    return res.sendStatus(400)
  }
  const stream = covers().openUploadStream(file.originalname, { metadata: { type: file.mimetype } })
  stream.end(file.buffer)
  // Only let a book reference the file once GridFS has finished writing it.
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
    // Supertest submits a real multipart upload without opening a public port.
    const { body } = await request(seedApp).post('/cover').attach('cover', coverPath(book)).expect(201)
    const record = new Book({ ...book, coverFileId: body.id })
    try {
      await record.save()
      added++
    } catch (error) {
      // The upload succeeded but no book owns this file.
      await covers().delete(record.coverFileId)
      throw error
    }
  }
  return added
}
