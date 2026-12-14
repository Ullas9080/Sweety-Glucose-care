import { Router } from 'express'
import * as readingsController from '../controllers/readingsController.js'

const router = Router()
router.get('/', readingsController.list)
router.post('/', readingsController.create)
router.patch('/:id', readingsController.update)
router.delete('/:id', readingsController.remove)

export default router
