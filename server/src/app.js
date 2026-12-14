import express from 'express'
import cookieParser from 'cookie-parser'
import { authRoutes } from './routes/auth.js'
import { catalog } from './routes/catalog.js'
import { cart } from './routes/cart.js'
import { orderRoutes } from './routes/orders.js'

// Keep startup in server.js so tests can supply a disposable database and a fake mail sender.
export function createApp(secret, origin, sendReceiptMail) {
  const app = express()
  app.locals.secret = secret
  app.use((req, res, next) => {
    // Browsers attach the session cookie automatically. Check the origin on browser writes.
    const isWrite = !['GET', 'HEAD'].includes(req.method)
    if (isWrite && req.headers.origin && req.headers.origin !== origin) {
      return res.status(403).json({ message: 'Unrecognized request origin.' })
    }
    next()
  })
  app.use(express.json({ limit: '32kb' }))
  app.use(cookieParser())
  app.use('/api/auth', authRoutes(origin.startsWith('https:')))
  app.use('/api', catalog)
  app.use('/api/cart', cart)
  app.use('/api/orders', orderRoutes(sendReceiptMail))
  app.use((req, res) => res.status(404).json({ message: 'Resource not found.' }))
  app.use((err, req, res, next) => {
    if (res.headersSent) return next(err)
    // The unique index handles two registrations arriving with the same email at once.
    if (err.code === 11000 && err.keyPattern?.email) {
      return res.status(409).json({ message: 'Email already registered.' })
    }
    if (err.status >= 400 && err.status < 500) {
      return res.status(err.status).json({ message: 'Invalid request.' })
    }
    res.status(500).json({ message: 'Unexpected server error.' })
  })
  return app
}
