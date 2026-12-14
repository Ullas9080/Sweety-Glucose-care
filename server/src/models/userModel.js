import { pool } from '../database.js'

export async function createUser({ name, email, passwordHash, role }) {
  const result = await pool.query(
    'INSERT INTO users (name, email, password_hash, role) VALUES ($1, $2, $3, $4) RETURNING id, name, email, role',
    [name, email, passwordHash, role],
  )
  return result.rows[0]
}

export async function findUserByEmail(email) {
  const result = await pool.query('SELECT id, name, email, role, password_hash FROM users WHERE email = $1', [email])
  return result.rows[0] || null
}

export async function findUserRole(id) {
  const result = await pool.query('SELECT role FROM users WHERE id = $1', [id])
  return result.rows[0]?.role || null
}

export async function findPublicUserById(id) {
  const result = await pool.query('SELECT id, name, email, role FROM users WHERE id = $1', [id])
  return result.rows[0] || null
}
