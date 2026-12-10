import { Router } from 'express';
import { authenticate } from '../../middlewares/auth.middleware.js';
import { validateBody } from '../../middlewares/validate.middleware.js';
import { create, getAll, getById, update, remove } from './wallet.controller.js';

const router = Router();

// Seluruh endpoint wallets wajib membawa JWT Bearer Token
router.use(authenticate);

router.post(
  '/',
  validateBody({
    name: ['required'],
  }),
  create
);

router.get('/', getAll);
router.get('/:id', getById);
router.patch('/:id', update);
router.delete('/:id', remove);

export default router;