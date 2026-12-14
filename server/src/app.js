import express from 'express'
import cookieParser from 'cookie-parser'
import { authRoutes } from './routes/auth.js'
import { catalog } from './routes/catalog.js'

export function createApp(secret, origin) {
  const app = express()
  app.locals.secret = secret
  app.use((req, res, next) => {
    if (!['GET', 'HEAD'].includes(req.method) && req.headers.origin && req.headers.origin !== origin) {
      return res.status(403).json({ message: 'Unrecognized request origin.' })
    }
    next()
  })
  app.use(express.json({ limit: '32kb' }))
  app.use(cookieParser())
  app.use('/api/auth', authRoutes(origin.startsWith('https:')))
  app.use('/api', catalog)
  app.use((req, res) => res.status(404).json({ message: 'Resource not found.' }))
  app.use((err, req, res, next) => {
    if (err.code === 11000) return res.status(409).json({ message: 'Email already registered.' })
    if (err.status >= 400 && err.status < 500) {
      return res.status(err.status).json({ message: 'Invalid request.' })
    }
    res.status(500).json({ message: 'Unexpected server error.' })
  })
  return app
}
