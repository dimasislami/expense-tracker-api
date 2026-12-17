import { Router } from 'express';
import { validateBody } from '../../middlewares/validate.middleware.js';
import { requireWritePermission } from '../../middlewares/workspace.middleware.js';
import { create, getAll, getById, update, remove } from './transaction.controller.js';

const router = Router();

// Catatan: authenticate & requireWorkspaceAccess sudah dijalankan di src/routes/index.js

router.post(
  '/',
  requireWritePermission,
  validateBody({
    wallet_id: ['required', 'uuid'],
    category_id: ['required', 'uuid'],
    type: ['required', 'in:INCOME,EXPENSE'],
    amount: ['required', 'numeric'],
  }),
  create
);

router.get('/', getAll);
router.get('/:id', getById);

router.patch(
  '/:id',
  requireWritePermission,
  validateBody({
    wallet_id: ['uuid'],
    category_id: ['uuid'],
    type: ['in:INCOME,EXPENSE'],
    amount: ['numeric'],
  }),
  update
);

router.delete('/:id', requireWritePermission, remove);

export default router;