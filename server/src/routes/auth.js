import { Router } from 'express'
import bcrypt from 'bcrypt'
import jwt from 'jsonwebtoken'
import { User } from '../models/User.js'
import { readSession, requireUser } from '../middleware/auth.js'

// Registration and login both hold a password hash in memory. Only return public fields.
function publicUser({ id, name, email }) {
  return { id, name, email }
}

function credentials(req, res, next) {
  const { email, password } = req.body ?? {}
  if (typeof email !== 'string' || email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
    return res.status(400).json({ message: 'Enter a valid email address.' })
  }
  // bcrypt only uses the first 72 bytes. A UTF-8 character can use several bytes.
  if (typeof password !== 'string' || password.length < 8 || Buffer.byteLength(password) > 72) {
    return res.status(400).json({ message: 'Use at least 8 characters and at most 72 bytes for your password.' })
  }
  req.body.email = email.trim().toLowerCase()
  next()
}

export function authRoutes(secure) {
  const router = Router()
  const cookie = { httpOnly: true, sameSite: 'lax', secure, path: '/' }
  const lifetimeSeconds = 3600

  function signIn(req, res, user) {
    const token = jwt.sign({ sub: user.id }, req.app.locals.secret, { expiresIn: lifetimeSeconds })
    res.cookie('session', token, { ...cookie, maxAge: lifetimeSeconds * 1000 })
    res.json(publicUser(user))
  }

  router.post('/register', credentials, async (req, res) => {
    const { name, email, password } = req.body
    if (typeof name !== 'string' || !name.trim() || name.trim().length > 100) {
      return res.status(400).json({ message: 'Enter a name of up to 100 characters.' })
    }
    const passwordHash = await bcrypt.hash(password, 12)
    const user = await User.create({ name, email, passwordHash })
    signIn(req, res.status(201), user)
  })

  router.post('/login', credentials, async (req, res) => {
    const { email, password } = req.body
    // The User schema excludes the hash from normal queries. Login needs it for comparison.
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
