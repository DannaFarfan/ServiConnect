import { Router } from 'express';
import { getDashboard, updateConfig } from '../controllers/adminController.js';
import { authenticate } from '../middlewares/authMiddleware.js';
import { authorize } from '../middlewares/roleMiddleware.js';

const router = Router();

router.get('/dashboard', authenticate, authorize('admin'), getDashboard);
router.patch('/config', authenticate, authorize('admin'), updateConfig);

export default router;
