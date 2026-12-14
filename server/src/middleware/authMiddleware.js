import jwt from 'jsonwebtoken'
import * as userModel from '../models/userModel.js'

export function requireAuth(req, res, next) {
  const [scheme, bearerToken] = (req.get('authorization') || '').split(' ')
  const cookieToken = (req.headers.cookie || '').split(';').map((item) => item.trim()).find((item) => item.startsWith('sweety_access='))?.slice('sweety_access='.length)
  const token = scheme === 'Bearer' ? bearerToken : cookieToken
  if (!token) return res.status(401).json({ message: 'Please log in to continue.' })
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
      const currentRole = await userModel.findUserRole(req.userId)
      if (!currentRole) return res.status(401).json({ message: 'Account not found. Please log in again.' })
      if (currentRole !== role) return res.status(403).json({ message: `${role === 'doctor' ? 'Doctor' : 'Patient'} access is required.` })
      req.role = role
      next()
    } catch (error) { next(error) }
  }
}

export const requireDoctor = requireRole('doctor')
export const requirePatient = requireRole('patient')
