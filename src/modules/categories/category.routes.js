import { Router } from 'express';
import { validateBody } from '../../middlewares/validate.middleware.js';
import { requireWritePermission } from '../../middlewares/workspace.middleware.js';
import { create, getAll, getById, update, remove } from './category.controller.js';

const router = Router();

// Catatan: authenticate & requireWorkspaceAccess sudah dijalankan di src/routes/index.js

router.post(
  '/',
  requireWritePermission,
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
  requireWritePermission,
  validateBody({
    type: ['in:INCOME,EXPENSE'],
  }),
  update
);

router.delete('/:id', requireWritePermission, remove);

export default router;