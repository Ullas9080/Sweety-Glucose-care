import bcrypt from 'bcryptjs'
import jwt from 'jsonwebtoken'
import { Router } from 'express'
import { pool } from './database.js'

export const authRouter = Router()
const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

function tokenFor(user) {
  return jwt.sign({ sub: user.id }, process.env.JWT_SECRET, { expiresIn: '7d' })
}

function publicUser(row) {
  return { id: row.id, name: row.name, email: row.email, role: row.role }
}

authRouter.post('/register', async (req, res, next) => {
  try {
    const name = typeof req.body.name === 'string' ? req.body.name.trim() : ''
    const email = typeof req.body.email === 'string' ? req.body.email.trim().toLowerCase() : ''
    const password = typeof req.body.password === 'string' ? req.body.password : ''
    const role = req.body.role || 'patient'
    if (name.length < 2 || name.length > 80) return res.status(400).json({ message: 'Please enter a name between 2 and 80 characters.' })
    if (!emailPattern.test(email) || email.length > 254) return res.status(400).json({ message: 'Please enter a valid email address.' })
    if (password.length < 8 || password.length > 72) return res.status(400).json({ message: 'Password must be between 8 and 72 characters.' })
    if (!['patient', 'doctor'].includes(role)) return res.status(400).json({ message: 'Please choose a valid account type.' })
    const passwordHash = await bcrypt.hash(password, 12)
    const result = await pool.query(
      'INSERT INTO users (name, email, password_hash, role) VALUES ($1, $2, $3, $4) RETURNING id, name, email, role',
      [name, email, passwordHash, role],
    )
    const user = publicUser(result.rows[0])
    res.status(201).json({ user, token: tokenFor(user) })
  } catch (error) {
    if (error.code === '23505') return res.status(409).json({ message: 'An account with this email already exists.' })
    next(error)
  }
})

authRouter.post('/login', async (req, res, next) => {
  try {
    const email = typeof req.body.email === 'string' ? req.body.email.trim().toLowerCase() : ''
    const password = typeof req.body.password === 'string' ? req.body.password : ''
    const result = await pool.query('SELECT id, name, email, role, password_hash FROM users WHERE email = $1', [email])
    const row = result.rows[0]
    if (!row || !(await bcrypt.compare(password, row.password_hash))) {
      return res.status(401).json({ message: 'Email or password is incorrect.' })
    }
    const user = publicUser(row)
    res.json({ user, token: tokenFor(user) })
  } catch (error) { next(error) }
})

export function requireAuth(req, res, next) {
  const [scheme, token] = (req.get('authorization') || '').split(' ')
  if (scheme !== 'Bearer' || !token) return res.status(401).json({ message: 'Please log in to continue.' })
  try {
    req.userId = jwt.verify(token, process.env.JWT_SECRET).sub
    next()
  } catch {
    return res.status(401).json({ message: 'Your session has expired. Please log in again.' })
  }
}

function requireRole(role) {
  return async (req, res, next) => {
    try {
      const result = await pool.query('SELECT role FROM users WHERE id = $1', [req.userId])
      if (!result.rowCount) return res.status(401).json({ message: 'Account not found. Please log in again.' })
      if (result.rows[0].role !== role) return res.status(403).json({ message: `${role === 'doctor' ? 'Doctor' : 'Patient'} access is required.` })
      req.role = role
      next()
    } catch (error) { next(error) }
  }
}

export const requireDoctor = requireRole('doctor')
export const requirePatient = requireRole('patient')
