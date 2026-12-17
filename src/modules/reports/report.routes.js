import { Router } from 'express';
import { getSummary, getCharts, exportExcel } from './report.controller.js';

const router = Router();

// Catatan: authenticate & requireWorkspaceAccess sudah dijalankan di src/routes/index.js

router.get('/summary', getSummary);
router.get('/charts', getCharts);
router.get('/export/excel', exportExcel);

export default router;