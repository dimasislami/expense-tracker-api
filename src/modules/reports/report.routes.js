import { Router } from 'express';
import { authenticate } from '../../middlewares/auth.middleware.js';
import { getSummary, getCharts, exportExcel } from './report.controller.js';

const router = Router();

router.use(authenticate);

router.get('/summary', getSummary);
router.get('/charts', getCharts);
router.get('/export/excel', exportExcel);

export default router;