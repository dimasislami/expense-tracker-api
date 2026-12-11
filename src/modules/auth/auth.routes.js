import { Router } from 'express';
import { authenticate } from '../../middlewares/auth.middleware.js';
import { validateBody } from '../../middlewares/validate.middleware.js';
import { register, login, getMe, updateMe, logout } from './auth.controller.js';

const router = Router();

// Public routes
router.post(
  '/register',
  validateBody({
    name: ['required'],
    email: ['required', 'email'],
    password: ['required', 'min:6'],
  }),
  register
);

router.post(
  '/login',
  validateBody({
    email: ['required', 'email'],
    password: ['required'],
  }),
  login
);

// Protected routes (wajib membawa header Authorization: Bearer <token>)
router.get('/me', authenticate, getMe);
router.patch('/me', authenticate, updateMe);
router.post('/logout', authenticate, logout);

export default router;