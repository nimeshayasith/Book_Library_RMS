import jwt from 'jsonwebtoken'
import mongoose from 'mongoose'
import { User } from '../models/User.js'

export async function readSession(req) {
  if (!req.cookies.session) return null
  let claims
  try {
    claims = jwt.verify(req.cookies.session, req.app.locals.secret, { algorithms: ['HS256'] })
  } catch {
    return null
  }
  // Only accept the expiring, user-specific sessions issued by signIn.
  if (!Number.isInteger(claims.exp) || !mongoose.isObjectIdOrHexString(claims.sub)) return null

  // Keep database errors outside the JWT catch so an outage isn't mistaken for logout.
  return User.findById(claims.sub)
}

// The public session check allows guests. Protected routes require an existing account.
export async function requireUser(req, res, next) {
  req.user = await readSession(req)
  if (!req.user) return res.status(401).json({ message: 'Please log in again.' })
  next()
}
