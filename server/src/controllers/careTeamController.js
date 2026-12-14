import * as careTeamModel from '../models/careTeamModel.js'
import * as readingModel from '../models/readingModel.js'
import { HttpError } from '../utils/httpError.js'

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

export async function listDoctors(req, res, next) {
  try { res.json({ doctors: await careTeamModel.listDoctorsForPatient(req.userId) }) }
  catch (error) { next(error) }
}

export async function connectDoctor(req, res, next) {
  const email = typeof req.body?.doctorEmail === 'string' ? req.body.doctorEmail.trim().toLowerCase() : ''
  if (!emailPattern.test(email)) return res.status(400).json({ message: 'Enter a valid doctor email address.' })
  try {
    const created = await careTeamModel.connectDoctor(req.userId, email)
    if (created === null) return res.status(404).json({ message: 'No doctor account was found for that email.' })
    res.status(created ? 201 : 200).json({ message: 'Doctor connected to your care team.' })
  } catch (error) { next(error) }
}

export async function removeDoctor(req, res, next) {
  if (!isUuid(req.params.doctorId)) return res.status(404).json({ message: 'Doctor assignment not found.' })
  try {
    if (!await careTeamModel.removeDoctor(req.userId, req.params.doctorId)) return res.status(404).json({ message: 'Doctor assignment not found.' })
    res.status(204).end()
  } catch (error) { next(error) }
}

export async function listPatients(req, res, next) {
  try { res.json({ patients: await careTeamModel.listPatientsForDoctor(req.userId) }) }
  catch (error) { next(error) }
}

export async function listPatientReadings(req, res, next) {
  return readingModelController(req, res, next, false)
}

export async function getPatientReport(req, res, next) {
  return readingModelController(req, res, next, true)
}

async function readingModelController(req, res, next, reports) {
  if (!isUuid(req.params.patientId)) return res.status(404).json({ message: 'Patient not found.' })
  try {
    if (!await careTeamModel.doctorCanViewPatient(req.userId, req.params.patientId)) return res.status(404).json({ message: 'Patient not found.' })
    if (reports) {
      const date = req.query.date || new Intl.DateTimeFormat('en-CA', {
        timeZone: process.env.APP_TIME_ZONE || 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit',
      }).format(new Date())
      validateDate(date)
      return res.json(await readingModel.getReportData(req.params.patientId, date))
    }
    const { page, limit } = parsePagination(req.query)
    const date = req.query.date
    if (date) validateDate(date)
    return res.json(await readingModel.listReadings(req.params.patientId, { date, page, limit }))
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
