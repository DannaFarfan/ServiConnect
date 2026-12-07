import { Router } from 'express';
import { classifyProblem } from '../controllers/aiController.js';
import { authenticate } from '../middlewares/authMiddleware.js';
import { authorize } from '../middlewares/roleMiddleware.js';

const router = Router();

router.post('/classify', authenticate, authorize('cliente'), classifyProblem);

export default router;
