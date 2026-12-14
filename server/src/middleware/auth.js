import jwt from 'jsonwebtoken'
import { User } from '../models/User.js'

export async function readSession(req) {
  if (!req.cookies.session) return null
  let id
  try {
    id = jwt.verify(req.cookies.session, req.app.locals.secret, { algorithms: ['HS256'] }).sub
  } catch {
    return null
  }
  return User.findById(id)
}

export async function requireUser(req, res, next) {
  req.user = await readSession(req)
  if (!req.user) return res.status(401).json({ message: 'Please log in again.' })
  next()
}
