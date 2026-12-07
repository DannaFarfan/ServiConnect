import { Router } from 'express';
import {
  createRequest,
  listRequests,
  getRequestById,
  updateRequestStatus,
  rejectRequest,
  reviewRequest,
} from '../controllers/requestController.js';
import { authenticate } from '../middlewares/authMiddleware.js';
import { authorize } from '../middlewares/roleMiddleware.js';

const router = Router();

router.post('/', authenticate, authorize('cliente'), createRequest);
router.get('/', authenticate, listRequests);
router.get('/:id', authenticate, getRequestById);
router.patch('/:id/status', authenticate, authorize('tecnico', 'cliente'), updateRequestStatus);
router.post('/:id/reject', authenticate, authorize('tecnico'), rejectRequest);
router.post('/:id/review', authenticate, authorize('cliente'), reviewRequest);

export default router;
