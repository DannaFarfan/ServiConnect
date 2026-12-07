import { Router } from 'express';
import {
  registerTechnician,
  approveTechnician,
  updateAvailability,
  listTechnicians,
} from '../controllers/technicianController.js';
import { authenticate } from '../middlewares/authMiddleware.js';
import { authorize } from '../middlewares/roleMiddleware.js';

const router = Router();

router.post('/register', registerTechnician);
router.patch('/:id/approve', authenticate, authorize('admin'), approveTechnician);
router.patch('/:id/availability', authenticate, authorize('tecnico'), updateAvailability);
router.get('/', authenticate, authorize('cliente', 'admin'), listTechnicians);

export default router;
