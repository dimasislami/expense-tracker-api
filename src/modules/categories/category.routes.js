import { Router } from 'express';
import { authenticate } from '../../middlewares/auth.middleware.js';
import { validateBody } from '../../middlewares/validate.middleware.js';
import { create, getAll, getById, update, remove } from './category.controller.js';

const router = Router();

// Seluruh endpoint categories wajib membawa JWT Bearer Token
router.use(authenticate);

router.post(
  '/',
  validateBody({
    name: ['required'],
    type: ['required', 'in:INCOME,EXPENSE'],
  }),
  create
);

router.get('/', getAll);
router.get('/:id', getById);

router.patch(
  '/:id',
  validateBody({
    type: ['in:INCOME,EXPENSE'],
  }),
  update
);

router.delete('/:id', remove);

export default router;