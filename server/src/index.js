import 'dotenv/config'
import express from 'express'
import cors from 'cors'
import authRoutes from './routes/authRoutes.js'
import readingRoutes from './routes/readingRoutes.js'
import reportRoutes from './routes/reportRoutes.js'
import { assignmentsRouter, doctorRouter } from './routes/careTeamRoutes.js'
import { requireAuth, requireDoctor, requirePatient } from './middleware/authMiddleware.js'
import { pool } from './database.js'

const app = express()
const port = Number(process.env.PORT || 4000)

app.disable('x-powered-by')
app.use(cors({ origin: process.env.CLIENT_ORIGIN || 'http://localhost:5173', credentials: true }))
app.use(express.json({ limit: '20kb' }))
app.get('/api/health', async (_req, res) => {
  try { await pool.query('SELECT 1'); res.json({ status: 'ok', database: 'connected' }) }
  catch { res.status(503).json({ status: 'unavailable', database: 'disconnected' }) }
})
app.use('/api/auth', authRoutes)
app.use('/api/readings', requireAuth, requirePatient, readingRoutes)
app.use('/api/reports', requireAuth, requirePatient, reportRoutes)
app.use('/api/assignments', requireAuth, requirePatient, assignmentsRouter)
app.use('/api/doctor', requireAuth, requireDoctor, doctorRouter)
app.use((req, res) => res.status(404).json({ message: 'Page not found.' }))
app.use((error, _req, res, _next) => {
  console.error(error)
  res.status(error.status || 500).json({ message: error.status ? error.message : 'Something went wrong. Please try again.' })
})

const server = app.listen(port, () => console.log(`Sweety API listening on http://localhost:${port}`))
async function shutdown() {
  server.close(async () => { await pool.end(); process.exit(0) })
}
process.on('SIGINT', shutdown)
process.on('SIGTERM', shutdown)
