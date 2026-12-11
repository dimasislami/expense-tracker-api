import { Router } from 'express';
import { authenticate } from '../../middlewares/auth.middleware.js';
import { validateBody } from '../../middlewares/validate.middleware.js';
import { create, getAll, getById, update, remove } from './budget.controller.js';

const router = Router();

router.use(authenticate);

router.post(
  '/',
  validateBody({
    category_id: ['required'],
    amount: ['required', 'numeric'],
    month: ['required', 'numeric'],
    year: ['required', 'numeric'],
  }),
  create
);

router.get('/', getAll);
router.get('/:id', getById);

router.patch(
  '/:id',
  validateBody({
    amount: ['required', 'numeric'],
  }),
  update
);

router.delete('/:id', remove);

export default router;