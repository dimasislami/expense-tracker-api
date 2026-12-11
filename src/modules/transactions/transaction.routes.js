import { Router } from 'express';
import { authenticate } from '../../middlewares/auth.middleware.js';
import { validateBody } from '../../middlewares/validate.middleware.js';
import { create, getAll, getById, update, remove } from './transaction.controller.js';

const router = Router();

router.use(authenticate);

router.post(
  '/',
  validateBody({
    wallet_id: ['required'],
    category_id: ['required'],
    type: ['required', 'in:INCOME,EXPENSE'],
    amount: ['required', 'numeric'],
  }),
  create
);

router.get('/', getAll);
router.get('/:id', getById);

router.patch(
  '/:id',
  validateBody({
    type: ['in:INCOME,EXPENSE'],
    amount: ['numeric'],
  }),
  update
);

router.delete('/:id', remove);

export default router;