import { pool } from '../database.js'
import { summarize } from '../validation.js'
import { HttpError } from '../utils/httpError.js'

export function formatReading(row) {
  return {
    id: row.id,
    date: row.date,
    slot: row.slot,
    value: Number(row.value),
    time: new Intl.DateTimeFormat('en-IN', {
      hour: 'numeric', minute: '2-digit', timeZone: process.env.APP_TIME_ZONE || 'Asia/Kolkata',
    }).format(new Date(row.created_at)),
  }
}

export async function listReadings(userId, { date, page, limit }) {
  const offset = (page - 1) * limit
  const filter = date ? 'user_id = $1 AND date = $2' : 'user_id = $1'
  const values = date ? [userId, date] : [userId]
  const [countResult, rowsResult] = await Promise.all([
    pool.query(`SELECT count(*)::int AS total FROM readings WHERE ${filter}`, values),
    pool.query(
      `SELECT id, date::text, slot, value, created_at FROM readings
       WHERE ${filter} ORDER BY date DESC, created_at DESC LIMIT $${values.length + 1} OFFSET $${values.length + 2}`,
      [...values, limit, offset],
    ),
  ])
  const total = countResult.rows[0].total
  return {
    readings: rowsResult.rows.map(formatReading),
    pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
  }
}

export async function createReading(userId, reading) {
  const client = await pool.connect()
  try {
    await client.query('BEGIN')
    await lockDay(client, userId, reading.date)
    const count = await client.query('SELECT count(*)::int AS count FROM readings WHERE user_id = $1 AND date = $2', [userId, reading.date])
    if (count.rows[0].count >= 4) throw new HttpError(409, 'You can add only 4 readings per day.')
    const duplicate = await client.query('SELECT 1 FROM readings WHERE user_id = $1 AND date = $2 AND slot = $3', [userId, reading.date, reading.slot])
    if (duplicate.rowCount) throw new HttpError(409, duplicateSlotMessage(reading.slot))
    const result = await client.query(
      'INSERT INTO readings (user_id, date, slot, value) VALUES ($1, $2, $3, $4) RETURNING id, date::text, slot, value, created_at',
      [userId, reading.date, reading.slot, Number(reading.value)],
    )
    await client.query('COMMIT')
    return formatReading(result.rows[0])
  } catch (error) {
    await client.query('ROLLBACK').catch(() => {})
    if (error.code === '23505') throw new HttpError(409, duplicateSlotMessage(reading.slot))
    throw error
  } finally { client.release() }
}

export async function updateReading(userId, id, reading) {
  const client = await pool.connect()
  try {
    await client.query('BEGIN')
    await lockDay(client, userId, reading.date)
    const existing = await client.query('SELECT id FROM readings WHERE id = $1 AND user_id = $2 FOR UPDATE', [id, userId])
    if (!existing.rowCount) throw new HttpError(404, 'Reading not found.')
    const duplicate = await client.query('SELECT 1 FROM readings WHERE user_id = $1 AND date = $2 AND slot = $3 AND id <> $4', [userId, reading.date, reading.slot, id])
    if (duplicate.rowCount) throw new HttpError(409, duplicateSlotMessage(reading.slot))
    const count = await client.query('SELECT count(*)::int AS count FROM readings WHERE user_id = $1 AND date = $2 AND id <> $3', [userId, reading.date, id])
    if (count.rows[0].count >= 4) throw new HttpError(409, 'You can add only 4 readings per day.')
    const result = await client.query(
      'UPDATE readings SET date = $1, slot = $2, value = $3, updated_at = now() WHERE id = $4 AND user_id = $5 RETURNING id, date::text, slot, value, created_at',
      [reading.date, reading.slot, Number(reading.value), id, userId],
    )
    await client.query('COMMIT')
    return formatReading(result.rows[0])
  } catch (error) {
    await client.query('ROLLBACK').catch(() => {})
    if (error.code === '23505') throw new HttpError(409, duplicateSlotMessage(reading.slot))
    throw error
  } finally { client.release() }
}

export async function deleteReading(userId, id) {
  const result = await pool.query('DELETE FROM readings WHERE id = $1 AND user_id = $2', [id, userId])
  return result.rowCount > 0
}

export async function getReportData(userId, selectedDate) {
  const [year, month] = selectedDate.split('-').map(Number)
  const monthStart = `${selectedDate.slice(0, 7)}-01`
  const previousMonthStart = new Date(Date.UTC(year, month - 2, 1)).toISOString().slice(0, 10)
  const [dailyRows, mtdRows, previousRows, trendRows] = await Promise.all([
    pool.query('SELECT id, date::text, slot, value, created_at FROM readings WHERE user_id = $1 AND date = $2 ORDER BY created_at', [userId, selectedDate]),
    pool.query('SELECT value FROM readings WHERE user_id = $1 AND date >= $2 AND date <= $3', [userId, monthStart, selectedDate]),
    pool.query('SELECT value FROM readings WHERE user_id = $1 AND date >= $2 AND date < $3', [userId, previousMonthStart, monthStart]),
    pool.query('SELECT date::text, round(avg(value)::numeric, 1)::float AS average FROM readings WHERE user_id = $1 AND date >= $2 AND date <= $3 GROUP BY date ORDER BY date', [userId, monthStart, selectedDate]),
  ])
  const previousLabel = new Date(Date.UTC(year, month - 2, 1)).toLocaleDateString('en-IN', { month: 'long', year: 'numeric', timeZone: 'UTC' })
  return {
    daily: { ...summarize(dailyRows.rows.map((row) => row.value)), readings: dailyRows.rows.map(formatReading) },
    monthToDate: summarize(mtdRows.rows.map((row) => row.value)),
    previousMonth: {
      ...summarize(previousRows.rows.map((row) => row.value)), label: previousLabel,
      start: previousMonthStart, end: new Date(Date.UTC(year, month - 1, 0)).toISOString().slice(0, 10),
    },
    comparison: { average: summarize(previousRows.rows.map((row) => row.value)).average },
    trend: trendRows.rows,
  }
}

async function lockDay(client, userId, date) {
  await client.query('SELECT pg_advisory_xact_lock(hashtext($1))', [`${userId}:${date}`])
}

function duplicateSlotMessage(slot) {
  const article = slot.startsWith('After') ? 'an' : 'a'
  return `You already have ${article} ${slot} reading for this date.`
}
