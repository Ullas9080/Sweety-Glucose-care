import { Router } from 'express'
import * as careTeamController from '../controllers/careTeamController.js'

export const assignmentsRouter = Router()
assignmentsRouter.get('/', careTeamController.listDoctors)
assignmentsRouter.post('/', careTeamController.connectDoctor)
assignmentsRouter.delete('/:doctorId', careTeamController.removeDoctor)

export const doctorRouter = Router()
doctorRouter.get('/patients', careTeamController.listPatients)
doctorRouter.get('/patients/:patientId/readings', careTeamController.listPatientReadings)
doctorRouter.get('/patients/:patientId/reports', careTeamController.getPatientReport)
