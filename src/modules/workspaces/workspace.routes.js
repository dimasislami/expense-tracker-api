import { Router } from 'express';
import { validateBody } from '../../middlewares/validate.middleware.js';
import * as workspaceController from './workspace.controller.js';

const router = Router();

router.get('/', workspaceController.getAll);
router.post(
  '/',
  validateBody({
    name: ['required'],
  }),
  workspaceController.create
);
router.get('/:id/members', workspaceController.getMembers);
router.post(
  '/:id/members',
  validateBody({
    email: ['required', 'email'],
    role: ['in:OWNER,EDITOR,VIEWER'],
  }),
  workspaceController.inviteMember
);
router.delete('/:id/members/:userId', workspaceController.removeMember);

export default router;