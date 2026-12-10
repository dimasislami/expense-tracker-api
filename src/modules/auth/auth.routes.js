import { Router } from 'express';
import { authenticate } from '../../middlewares/auth.middleware.js';
import {
  register,
  login,
  getProfile,
  updateProfile,
} from './auth.controller.js';

const router = Router();

// Public routes
router.post('/register', register);
router.post('/login', login);

// Protected routes (wajib membawa header Authorization: Bearer <token>)
router.get('/me', authenticate, getProfile);
router.patch('/me', authenticate, updateProfile);

export default router;