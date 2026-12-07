import { Router } from 'express';
import { registerClient, login } from '../controllers/authController.js';

const router = Router();

router.post('/register', registerClient);
router.post('/login', login);

export default router;
