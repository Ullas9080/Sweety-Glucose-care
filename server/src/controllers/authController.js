import bcrypt from 'bcryptjs'
import jwt from 'jsonwebtoken'
import * as userModel from '../models/userModel.js'

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

function createToken(user) {
  return jwt.sign({ sub: user.id }, process.env.JWT_SECRET, { expiresIn: '7d' })
}

function publicUser(user) {
  return { id: user.id, name: user.name, email: user.email, role: user.role }
}

function setAccessCookie(res, user) {
  res.cookie('sweety_access', createToken(user), {
    httpOnly: true,
    secure: process.env.COOKIE_SECURE !== 'false',
    sameSite: 'lax',
    path: '/api',
    maxAge: 7 * 24 * 60 * 60 * 1000,
  })
}

export async function register(req, res, next) {
  const body = req.body || {}
  const name = typeof body.name === 'string' ? body.name.trim() : ''
  const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : ''
  const password = typeof body.password === 'string' ? body.password : ''
  const role = body.role || 'patient'
  if (name.length < 2 || name.length > 80) return res.status(400).json({ message: 'Please enter a name between 2 and 80 characters.' })
  if (!emailPattern.test(email) || email.length > 254) return res.status(400).json({ message: 'Please enter a valid email address.' })
  if (password.length < 8 || password.length > 72) return res.status(400).json({ message: 'Password must be between 8 and 72 characters.' })
  if (!['patient', 'doctor'].includes(role)) return res.status(400).json({ message: 'Please choose a valid account type.' })
  try {
    const passwordHash = await bcrypt.hash(password, 12)
    const user = publicUser(await userModel.createUser({ name, email, passwordHash, role }))
    setAccessCookie(res, user)
    res.status(201).json({ user })
  } catch (error) {
    if (error.code === '23505') return res.status(409).json({ message: 'An account with this email already exists.' })
    next(error)
  }
}

export async function login(req, res, next) {
  const body = req.body || {}
  const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : ''
  const password = typeof body.password === 'string' ? body.password : ''
  try {
    const record = await userModel.findUserByEmail(email)
    if (!record || !(await bcrypt.compare(password, record.password_hash))) {
      return res.status(401).json({ message: 'Email or password is incorrect.' })
    }
    const user = publicUser(record)
    setAccessCookie(res, user)
    res.json({ user })
  } catch (error) { next(error) }
}

export async function currentUser(req, res, next) {
  try {
    const user = await userModel.findPublicUserById(req.userId)
    if (!user) return res.status(401).json({ message: 'Account not found. Please log in again.' })
    res.json({ user })
  } catch (error) { next(error) }
}

export function logout(_req, res) {
  res.clearCookie('sweety_access', {
    httpOnly: true,
    secure: process.env.COOKIE_SECURE !== 'false',
    sameSite: 'lax',
    path: '/api',
  })
  res.status(204).end()
}
