import { Router } from 'express';
import prisma from '../config/database.js';
import { HTTP_STATUS } from '../constants/httpStatus.js';
import { MESSAGES } from '../constants/messages.js';
import { responser } from '../utils/apiResponse.js';
import { formatDate } from '../utils/date.js';

// Middlewares
import { authenticate } from '../middlewares/auth.middleware.js'; // Sesuaikan nama file auth middleware kamu
import { requireWorkspaceAccess } from '../middlewares/workspace.middleware.js';

// Module Routes
import authRoutes from '../modules/auth/auth.routes.js';
import workspaceRoutes from '../modules/workspaces/workspace.routes.js';
import walletRoutes from '../modules/wallets/wallet.routes.js';
import categoryRoutes from '../modules/categories/category.routes.js';
import transactionRoutes from '../modules/transactions/transaction.routes.js';
import budgetRoutes from '../modules/budgets/budget.routes.js';
import reportRoutes from '../modules/reports/report.routes.js';

const router = Router();

router.get('/health', async (req, res) => {
  await prisma.$queryRaw`SELECT 1`;
  return responser({
    res,
    statusCode: HTTP_STATUS.OK,
    message: MESSAGES.RETRIEVE_SUCCESS,
    data: {
      service: 'Expense Tracker API v1',
      database: 'connected',
      timestamp: formatDate(),
    },
  });
});

// Public / Auth
router.use('/auth', authRoutes);

// Manajemen Workspace & Anggota (wajib login, tanpa X-Workspace-Id)
router.use('/workspaces', authenticate, workspaceRoutes);

// Modul Keuangan (wajib login + validasi keanggotaan workspace via X-Workspace-Id)
router.use('/wallets', authenticate, requireWorkspaceAccess, walletRoutes);
router.use('/categories', authenticate, requireWorkspaceAccess, categoryRoutes);
router.use('/transactions', authenticate, requireWorkspaceAccess, transactionRoutes);
router.use('/budgets', authenticate, requireWorkspaceAccess, budgetRoutes);
router.use('/reports', authenticate, requireWorkspaceAccess, reportRoutes);

export default router;