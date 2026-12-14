import { Router } from 'express'
import { pool } from './database.js'
import { summarize, validateReading } from './validation.js'

export const readingsRouter = Router()

readingsRouter.get('/', async (req, res, next) => {
  try {
    const date = req.query.date
    const result = date
      ? await pool.query('SELECT id, date::text, slot, value, created_at FROM readings WHERE user_id = $1 AND date = $2 ORDER BY date, created_at', [req.userId, date])
      : await pool.query('SELECT id, date::text, slot, value, created_at FROM readings WHERE user_id = $1 ORDER BY date DESC, created_at DESC LIMIT 100', [req.userId])
    res.json({ readings: result.rows.map(formatReading) })
  } catch (error) { next(error) }
})

readingsRouter.post('/', async (req, res, next) => {
  const validationError = validateReading(req.body)
  if (validationError) return res.status(400).json({ message: validationError })
  const client = await pool.connect()
  try {
    await client.query('BEGIN')
    await lockDay(client, req.userId, req.body.date)
    const count = await client.query('SELECT count(*)::int AS count FROM readings WHERE user_id = $1 AND date = $2', [req.userId, req.body.date])
    if (count.rows[0].count >= 4) {
      await client.query('ROLLBACK')
      return res.status(409).json({ message: 'You can add only 4 readings per day.' })
    }
    const duplicate = await client.query('SELECT 1 FROM readings WHERE user_id = $1 AND date = $2 AND slot = $3', [req.userId, req.body.date, req.body.slot])
    if (duplicate.rowCount) {
      await client.query('ROLLBACK')
      return res.status(409).json({ message: duplicateSlotMessage(req.body.slot) })
    }
    const result = await client.query(
      'INSERT INTO readings (user_id, date, slot, value) VALUES ($1, $2, $3, $4) RETURNING id, date::text, slot, value, created_at',
      [req.userId, req.body.date, req.body.slot, Number(req.body.value)],
    )
    await client.query('COMMIT')
    res.status(201).json({ reading: formatReading(result.rows[0]) })
  } catch (error) {
    await client.query('ROLLBACK').catch(() => {})
    if (error.code === '23505') return res.status(409).json({ message: duplicateSlotMessage(req.body.slot) })
    next(error)
  } finally { client.release() }
})

readingsRouter.patch('/:id', async (req, res, next) => {
  const validationError = validateReading(req.body)
  if (validationError) return res.status(400).json({ message: validationError })
  const client = await pool.connect()
  try {
    await client.query('BEGIN')
    await lockDay(client, req.userId, req.body.date)
    const existing = await client.query('SELECT id FROM readings WHERE id = $1 AND user_id = $2 FOR UPDATE', [req.params.id, req.userId])
    if (!existing.rowCount) {
      await client.query('ROLLBACK')
      return res.status(404).json({ message: 'Reading not found.' })
    }
    const duplicate = await client.query('SELECT 1 FROM readings WHERE user_id = $1 AND date = $2 AND slot = $3 AND id <> $4', [req.userId, req.body.date, req.body.slot, req.params.id])
    if (duplicate.rowCount) {
      await client.query('ROLLBACK')
      return res.status(409).json({ message: duplicateSlotMessage(req.body.slot) })
    }
    const count = await client.query('SELECT count(*)::int AS count FROM readings WHERE user_id = $1 AND date = $2 AND id <> $3', [req.userId, req.body.date, req.params.id])
    if (count.rows[0].count >= 4) {
      await client.query('ROLLBACK')
      return res.status(409).json({ message: 'You can add only 4 readings per day.' })
    }
    const result = await client.query(
      'UPDATE readings SET date = $1, slot = $2, value = $3, updated_at = now() WHERE id = $4 AND user_id = $5 RETURNING id, date::text, slot, value, created_at',
      [req.body.date, req.body.slot, Number(req.body.value), req.params.id, req.userId],
    )
    await client.query('COMMIT')
    res.json({ reading: formatReading(result.rows[0]) })
  } catch (error) {
    await client.query('ROLLBACK').catch(() => {})
    if (error.code === '23505') return res.status(409).json({ message: duplicateSlotMessage(req.body.slot) })
    next(error)
  } finally { client.release() }
})

readingsRouter.delete('/:id', async (req, res, next) => {
  try {
    const result = await pool.query('DELETE FROM readings WHERE id = $1 AND user_id = $2', [req.params.id, req.userId])
    if (!result.rowCount) return res.status(404).json({ message: 'Reading not found.' })
    res.status(204).end()
  } catch (error) { next(error) }
})

export function formatReading(row) {
  return { id: row.id, date: row.date, slot: row.slot, value: Number(row.value), time: new Intl.DateTimeFormat('en-IN', { hour: 'numeric', minute: '2-digit', timeZone: process.env.APP_TIME_ZONE || 'Asia/Kolkata' }).format(new Date(row.created_at)) }
}

async function lockDay(client, userId, date) {
  await client.query('SELECT pg_advisory_xact_lock(hashtext($1))', [`${userId}:${date}`])
}

function duplicateSlotMessage(slot) {
  const article = slot.startsWith('After') ? 'an' : 'a'
  return `You already have ${article} ${slot} reading for this date.`
}

export async function getReportData(userId, selectedDate, db = pool) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(selectedDate) || Number.isNaN(Date.parse(`${selectedDate}T00:00:00Z`)) || new Date(`${selectedDate}T00:00:00Z`).toISOString().slice(0, 10) !== selectedDate) {
    const error = new Error('Please provide a valid date as YYYY-MM-DD.')
    error.status = 400
    throw error
  }
  const [year, month] = selectedDate.split('-').map(Number)
  const monthStart = `${selectedDate.slice(0, 7)}-01`
  const previousMonthStart = new Date(Date.UTC(year, month - 2, 1)).toISOString().slice(0, 10)
  const selectedMonthEnd = new Date(Date.UTC(year, month, 0)).toISOString().slice(0, 10)
  const [dailyRows, mtdRows, previousRows, trendRows] = await Promise.all([
    db.query('SELECT id, date::text, slot, value, created_at FROM readings WHERE user_id = $1 AND date = $2 ORDER BY created_at', [userId, selectedDate]),
    db.query('SELECT value FROM readings WHERE user_id = $1 AND date >= $2 AND date <= $3', [userId, monthStart, selectedDate]),
    db.query('SELECT value FROM readings WHERE user_id = $1 AND date >= $2 AND date < $3', [userId, previousMonthStart, monthStart]),
    db.query('SELECT date::text, round(avg(value)::numeric, 1)::float AS average FROM readings WHERE user_id = $1 AND date >= $2 AND date <= $3 GROUP BY date ORDER BY date', [userId, monthStart, selectedDate]),
  ])
  const previousLabel = new Date(Date.UTC(year, month - 2, 1)).toLocaleDateString('en-IN', { month: 'long', year: 'numeric', timeZone: 'UTC' })
  return {
    daily: { ...summarize(dailyRows.rows.map((row) => row.value)), readings: dailyRows.rows.map(formatReading) },
    monthToDate: summarize(mtdRows.rows.map((row) => row.value)),
    previousMonth: { ...summarize(previousRows.rows.map((row) => row.value)), label: previousLabel, start: previousMonthStart, end: new Date(Date.UTC(year, month - 1, 0)).toISOString().slice(0, 10) },
    comparison: { average: summarize(previousRows.rows.map((row) => row.value)).average },
    trend: trendRows.rows,
  }
}

export const reportsRouter = Router()
reportsRouter.get('/', async (req, res, next) => {
  try {
    const date = req.query.date || new Intl.DateTimeFormat('en-CA', { timeZone: process.env.APP_TIME_ZONE || 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date())
    res.json(await getReportData(req.userId, date))
  } catch (error) { next(error) }
})
