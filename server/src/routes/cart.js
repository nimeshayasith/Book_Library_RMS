import { Router } from 'express'
import { requireUser } from '../middleware/auth.js'
import { normalizeCart, checkStock } from '../services/cart.js'

export const cart = Router()
cart.use(requireUser)

// Each guest cart gets a UUID from crypto.randomUUID() in the browser.
const guestCartId = /^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i

function sendCart(res, user) {
  res.set('Cache-Control', 'no-store').json({ items: user.cart, lastGuestCart: user.lastGuestCart })
}

cart.get('/', (req, res) => sendCart(res, req.user))

cart.put('/', async (req, res) => {
  const { items, guestCart } = req.body ?? {}
  const lines = normalizeCart(items)
  if (guestCart !== undefined && (typeof guestCart !== 'string' || !guestCartId.test(guestCart))) {
    return res.status(400).json({ message: 'Invalid guest cart ID.' })
  }
  if (!lines) {
    return res.status(400).json({ message: 'Check the book, format and quantity for each item.' })
  }
  const issue = await checkStock(lines)
  if (issue) return res.status(issue.status).json({ message: issue.message })

  // PUT replaces the whole cart. Save the merge ID in the same write so a refresh
  // can recognize a successful merge even if the browser missed the response.
  if (guestCart) req.user.lastGuestCart = guestCart
  req.user.cart = lines
  await req.user.save()
  sendCart(res, req.user)
})
