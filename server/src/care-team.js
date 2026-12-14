import { Router } from 'express'
import { pool } from './database.js'
import { formatReading, getReportData } from './readings.js'

export const assignmentsRouter = Router()
export const doctorRouter = Router()

assignmentsRouter.get('/', async (req, res, next) => {
  try {
    const result = await pool.query(
      `SELECT u.id, u.name, u.email, a.created_at
       FROM patient_doctor_assignments a
       JOIN users u ON u.id = a.doctor_id
       WHERE a.patient_id = $1 AND u.role = 'doctor'
       ORDER BY u.name`,
      [req.userId],
    )
    res.json({ doctors: result.rows })
  } catch (error) { next(error) }
})

assignmentsRouter.post('/', async (req, res, next) => {
  const email = typeof req.body.doctorEmail === 'string' ? req.body.doctorEmail.trim().toLowerCase() : ''
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return res.status(400).json({ message: 'Enter a valid doctor email address.' })
  try {
    const doctor = await pool.query("SELECT id FROM users WHERE email = $1 AND role = 'doctor'", [email])
    if (!doctor.rowCount) return res.status(404).json({ message: 'No doctor account was found for that email.' })
    const result = await pool.query(
      `INSERT INTO patient_doctor_assignments (patient_id, doctor_id)
       VALUES ($1, $2) ON CONFLICT (patient_id, doctor_id) DO NOTHING
       RETURNING patient_id`,
      [req.userId, doctor.rows[0].id],
    )
    res.status(result.rowCount ? 201 : 200).json({ message: 'Doctor connected to your care team.' })
  } catch (error) { next(error) }
})

assignmentsRouter.delete('/:doctorId', async (req, res, next) => {
  if (!isUuid(req.params.doctorId)) return res.status(404).json({ message: 'Doctor assignment not found.' })
  try {
    const result = await pool.query(
      'DELETE FROM patient_doctor_assignments WHERE patient_id = $1 AND doctor_id = $2',
      [req.userId, req.params.doctorId],
    )
    if (!result.rowCount) return res.status(404).json({ message: 'Doctor assignment not found.' })
    res.status(204).end()
  } catch (error) { next(error) }
})

doctorRouter.get('/patients', async (req, res, next) => {
  try {
    const result = await pool.query(
      `SELECT u.id, u.name, u.email, a.created_at
       FROM patient_doctor_assignments a
       JOIN users u ON u.id = a.patient_id
       WHERE a.doctor_id = $1 AND u.role = 'patient'
       ORDER BY u.name`,
      [req.userId],
    )
    res.json({ patients: result.rows })
  } catch (error) { next(error) }
})

doctorRouter.get('/patients/:patientId/readings', async (req, res, next) => {
  if (!isUuid(req.params.patientId)) return res.status(404).json({ message: 'Patient not found.' })
  try {
    if (!await canViewPatient(req.userId, req.params.patientId)) return res.status(404).json({ message: 'Patient not found.' })
    const { date } = req.query
    const result = date
      ? await pool.query('SELECT id, date::text, slot, value, created_at FROM readings WHERE user_id = $1 AND date = $2 ORDER BY date, created_at', [req.params.patientId, date])
      : await pool.query('SELECT id, date::text, slot, value, created_at FROM readings WHERE user_id = $1 ORDER BY date DESC, created_at DESC LIMIT 100', [req.params.patientId])
    res.json({ readings: result.rows.map(formatReading) })
  } catch (error) { next(error) }
})

doctorRouter.get('/patients/:patientId/reports', async (req, res, next) => {
  if (!isUuid(req.params.patientId)) return res.status(404).json({ message: 'Patient not found.' })
  try {
    if (!await canViewPatient(req.userId, req.params.patientId)) return res.status(404).json({ message: 'Patient not found.' })
    const date = req.query.date || new Intl.DateTimeFormat('en-CA', {
      timeZone: process.env.APP_TIME_ZONE || 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit',
    }).format(new Date())
    res.json(await getReportData(req.params.patientId, date))
  } catch (error) { next(error) }
})

async function canViewPatient(doctorId, patientId) {
  const result = await pool.query(
    `SELECT 1 FROM patient_doctor_assignments a
     JOIN users p ON p.id = a.patient_id AND p.role = 'patient'
     WHERE a.doctor_id = $1 AND a.patient_id = $2`,
    [doctorId, patientId],
  )
  return result.rowCount > 0
}

function isUuid(value) {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value)
}
