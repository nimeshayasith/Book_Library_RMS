import mongoose from 'mongoose'
import { Book } from '../models/Book.js'
import { Order } from '../models/Order.js'
import { User } from '../models/User.js'
import { rentalDates, unitFee } from './rental.js'
import { sendReceipt } from './receipt.js'

export class CheckoutError extends Error {
  constructor(status, message) {
    super(message)
    this.status = status
  }
}

async function rentCopies({ bookId, format, quantity }, session) {
  // The stock check and decrement are one write. The positional $ updates only
  // the format that satisfied both conditions, even when another format is in stock.
  const availableEdition = { format, availableCopies: { $gte: quantity } }
  const book = await Book.findOneAndUpdate(
    { _id: bookId, formats: { $elemMatch: availableEdition } },
    { $inc: { 'formats.$.availableCopies': -quantity } },
    { session, projection: { title: 1 } },
  )

  if (!book) {
    // A failed conditional update returns no book. Look up the count for the cart error.
    const current = await Book.findById(bookId).session(session)
    const remaining = current?.formats.find(entry => entry.format === format)?.availableCopies ?? 0
    const title = current?.title ?? 'Missing book'
    throw new CheckoutError(409, `${title} (${format}) has ${remaining} available. Please edit your cart.`)
  }

  return { bookId, title: book.title, format, quantity, unitFee }
}

// Use the authenticated ID. Prices, dates and quantities come from the server.
async function saveRental(userId) {
  // MongoDB can retry the callback. Keep the rental timestamp stable across attempts.
  const dates = rentalDates()
  return mongoose.connection.transaction(async session => {
    // Read the cart again inside the transaction so concurrent checkouts see a cleared cart on retry.
    const user = await User.findById(userId).session(session)
    if (!user) throw new CheckoutError(401, 'Please log in again.')
    if (!user.cart.length) throw new CheckoutError(400, 'Your cart is empty.')

    // Run operations sequentially on the same session. Throwing on any line rolls back earlier writes.
    const items = []
    for (const line of user.cart) {
      items.push(await rentCopies(line, session))
    }

    const totalFee = items.reduce((sum, item) => sum + item.quantity * item.unitFee, 0)
    const order = new Order({ userId, items, totalFee, ...dates })
    await order.save({ session })
    user.cart = []
    await user.save({ session })
    return { order: order.toObject(), email: user.email }
  })
}

export async function checkout(userId, sendMail) {
  const { order, email } = await saveRental(userId)

  // Send once after commit. A retried transaction must never send a second receipt.
  order.emailStatus = await sendReceipt(order, email, sendMail)
  try {
    await Order.updateOne({ _id: order._id }, { $set: { emailStatus: order.emailStatus } })
  } catch {
    // The rental is already committed. Keep the confirmation usable even if the status write fails.
    console.error('Could not save receipt status for order', order._id)
  }
  return order
}
