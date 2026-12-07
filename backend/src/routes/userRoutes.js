import { Router } from 'express';
import { getMe, updateMe } from '../controllers/userController.js';
import { authenticate } from '../middlewares/authMiddleware.js';
import { authorize } from '../middlewares/roleMiddleware.js';

const router = Router();

router.get('/me', authenticate, getMe);
router.patch('/me', authenticate, authorize('cliente', 'tecnico'), updateMe);

export default router;
