import { Router } from 'express';
import prisma from '../config/database.js';
import { HTTP_STATUS } from '../constants/httpStatus.js';
import { MESSAGES } from '../constants/messages.js';
import { responser } from '../utils/apiResponse.js';
import authRoutes from '../modules/auth/auth.routes.js';
import { formatDate } from '../utils/date.js';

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

export default router;