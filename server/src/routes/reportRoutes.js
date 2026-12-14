import { Router } from 'express'
import * as readingsController from '../controllers/readingsController.js'

const router = Router()
router.get('/', readingsController.report)

export default router
