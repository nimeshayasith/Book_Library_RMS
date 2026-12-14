import { Router } from 'express'
import bcrypt from 'bcrypt'
import jwt from 'jsonwebtoken'
import { User } from '../models/User.js'
import { readSession, requireUser } from '../middleware/auth.js'

function publicUser({ id, name, email }) {
  return { id, name, email }
}

function credentials(req, res, next) {
  const { email, password } = req.body ?? {}
  if (typeof email !== 'string' || email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
    return res.status(400).json({ message: 'Enter a valid email address.' })
  }
  if (typeof password !== 'string' || password.length < 8 || Buffer.byteLength(password) > 72) {
    return res.status(400).json({ message: 'Use at least 8 characters and at most 72 bytes for your password.' })
  }
  req.body.email = email.trim().toLowerCase()
  next()
}

export function authRoutes(secure) {
  const router = Router()
  const cookie = { httpOnly: true, sameSite: 'lax', secure, path: '/' }
  const lifetime = 3600

  function signIn(req, res, user) {
    const token = jwt.sign({ sub: user.id }, req.app.locals.secret, { expiresIn: lifetime })
    res.cookie('session', token, { ...cookie, maxAge: lifetime * 1000 })
    res.json(publicUser(user))
  }

  router.post('/register', credentials, async (req, res) => {
    const { name, email, password } = req.body
    if (typeof name !== 'string' || !name.trim() || name.trim().length > 100) {
      return res.status(400).json({ message: 'Enter a name of up to 100 characters.' })
    }
    const user = await User.create({ name, email, passwordHash: await bcrypt.hash(password, 12) })
    signIn(req, res.status(201), user)
  })

  router.post('/login', credentials, async (req, res) => {
    const { email, password } = req.body
    const user = await User.findOne({ email }).select('+passwordHash')
    if (!user || !(await bcrypt.compare(password, user.passwordHash))) {
      return res.status(401).json({ message: 'Incorrect email or password.' })
    }
    signIn(req, res, user)
  })

  router.get('/session', async (req, res) => {
    const user = await readSession(req)
    res.set('Cache-Control', 'no-store').json({ user: user ? publicUser(user) : null })
  })

  router.get('/me', requireUser, (req, res) => res.json(publicUser(req.user)))
  router.post('/logout', (req, res) => res.clearCookie('session', cookie).sendStatus(204))
  return router
}
