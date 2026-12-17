import { Router } from 'express';
import { validateBody } from '../../middlewares/validate.middleware.js';
import { requireWritePermission } from '../../middlewares/workspace.middleware.js';
import { create, getAll, getById, update, remove } from './budget.controller.js';

const router = Router();

// Catatan: authenticate & requireWorkspaceAccess sudah dijalankan di src/routes/index.js

router.post(
  '/',
  requireWritePermission,
  validateBody({
    category_id: ['required', 'uuid'],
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
  requireWritePermission,
  validateBody({
    amount: ['required', 'numeric'],
  }),
  update
);

router.delete('/:id', requireWritePermission, remove);

export default router;