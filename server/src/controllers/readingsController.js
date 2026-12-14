import * as readingModel from '../models/readingModel.js'
import * as careTeamModel from '../models/careTeamModel.js'
import { todayInAppTimezone, validateReading } from '../validation.js'
import { HttpError } from '../utils/httpError.js'

export async function list(req, res, next) {
  try {
    const pagination = parsePagination(req.query)
    const date = req.query.date
    if (date) validateDate(date)
    res.json(await readingModel.listReadings(req.userId, { date, ...pagination }))
  } catch (error) { next(error) }
}

export async function create(req, res, next) {
  const reading = req.body || {}
  const error = validateReading(reading)
  if (error) return res.status(400).json({ message: error })
  try { res.status(201).json({ reading: await readingModel.createReading(req.userId, reading) }) }
  catch (caught) { next(caught) }
}

export async function update(req, res, next) {
  const reading = req.body || {}
  const error = validateReading(reading)
  if (error) return res.status(400).json({ message: error })
  try { res.json({ reading: await readingModel.updateReading(req.userId, req.params.id, reading) }) }
  catch (caught) { next(caught) }
}

export async function remove(req, res, next) {
  try {
    if (!await readingModel.deleteReading(req.userId, req.params.id)) return res.status(404).json({ message: 'Reading not found.' })
    res.status(204).end()
  } catch (error) { next(error) }
}

export async function report(req, res, next) {
  try {
    const date = req.query.date || todayInAppTimezone()
    validateDate(date)
    res.json(await readingModel.getReportData(req.userId, date))
  } catch (error) { next(error) }
}

export async function listPatientReadings(req, res, next) {
  if (!isUuid(req.params.patientId)) return res.status(404).json({ message: 'Patient not found.' })
  try {
    if (!await careTeamModel.doctorCanViewPatient(req.userId, req.params.patientId)) return res.status(404).json({ message: 'Patient not found.' })
    const pagination = parsePagination(req.query)
    const date = req.query.date
    if (date) validateDate(date)
    res.json(await readingModel.listReadings(req.params.patientId, { date, ...pagination }))
  } catch (error) { next(error) }
}

export async function patientReport(req, res, next) {
  if (!isUuid(req.params.patientId)) return res.status(404).json({ message: 'Patient not found.' })
  try {
    if (!await careTeamModel.doctorCanViewPatient(req.userId, req.params.patientId)) return res.status(404).json({ message: 'Patient not found.' })
    const date = req.query.date || todayInAppTimezone()
    validateDate(date)
    res.json(await readingModel.getReportData(req.params.patientId, date))
  } catch (error) { next(error) }
}

function parsePagination(query) {
  const page = Number(query.page ?? 1)
  const limit = Number(query.limit ?? 20)
  if (!Number.isInteger(page) || page < 1) throw new HttpError(400, 'Page must be a positive whole number.')
  if (!Number.isInteger(limit) || limit < 1 || limit > 100) throw new HttpError(400, 'Limit must be a whole number between 1 and 100.')
  return { page, limit }
}

function validateDate(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || Number.isNaN(Date.parse(`${value}T00:00:00Z`)) || new Date(`${value}T00:00:00Z`).toISOString().slice(0, 10) !== value) {
    throw new HttpError(400, 'Please provide a valid date as YYYY-MM-DD.')
  }
}

function isUuid(value) {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value)
}
