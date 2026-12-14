import { Router } from 'express'
import mongoose from 'mongoose'
import { requireUser } from '../middleware/auth.js'
import { Order } from '../models/Order.js'
import { checkout, CheckoutError } from '../services/checkout.js'
import { dateLabels, rentalDates } from '../services/rental.js'

export function orderRoutes(sendMail) {
  const router = Router()
  router.use(requireUser)
  router.use((req, res, next) => {
    res.set('Cache-Control', 'no-store')
    next()
  })

  router.get('/preview', (req, res) => res.json(dateLabels(rentalDates())))

  router.post('/', async (req, res) => {
    try {
      const order = await checkout(req.user.id, sendMail)
      res.status(201).json({ ...order, dates: dateLabels(order) })
    } catch (error) {
      if (error instanceof CheckoutError) return res.status(error.status).json({ message: error.message })
      // A standalone MongoDB server rejects transactions with IllegalOperation.
      if (error.code === 20) {
        return res.status(503).json({ message: 'Checkout requires a MongoDB replica set.' })
      }
      throw error
    }
  })

  router.get('/:id', async (req, res) => {
    if (!mongoose.isObjectIdOrHexString(req.params.id)) return res.status(400).json({ message: 'Invalid order ID.' })
    // Match the owner in the query so another reader's order looks like a missing order.
    const order = await Order.findOne({ _id: req.params.id, userId: req.user.id }).lean()
    if (!order) return res.status(404).json({ message: 'Order not found.' })
    res.json({ ...order, dates: dateLabels(order) })
  })
  return router
}
