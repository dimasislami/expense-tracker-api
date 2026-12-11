import { Router } from 'express';
import prisma from '../config/database.js';
import { HTTP_STATUS } from '../constants/httpStatus.js';
import { MESSAGES } from '../constants/messages.js';
import { responser } from '../utils/apiResponse.js';
import { formatDate } from '../utils/date.js';
import authRoutes from '../modules/auth/auth.routes.js';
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

router.use('/auth', authRoutes);
router.use('/wallets', walletRoutes);
router.use('/categories', categoryRoutes);
router.use('/transactions', transactionRoutes);
router.use('/budgets', budgetRoutes);
router.use('/reports', reportRoutes);

export default router;