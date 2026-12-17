import { HTTP_STATUS } from '../../constants/httpStatus.js';
import { MESSAGES } from '../../constants/messages.js';
import { responser } from '../../utils/apiResponse.js';
import * as reportService from './report.service.js';

export const getSummary = async (req, res) => {
  const summary = await reportService.getMonthlySummary(req.workspaceId, req.query);

  return responser({
    res,
    statusCode: HTTP_STATUS.OK,
    message: MESSAGES.RETRIEVE_SUCCESS,
    data: summary,
  });
};

export const getCharts = async (req, res) => {
  const charts = await reportService.getDashboardCharts(req.workspaceId, req.query);

  return responser({
    res,
    statusCode: HTTP_STATUS.OK,
    message: MESSAGES.RETRIEVE_SUCCESS,
    data: charts,
  });
};

export const exportExcel = async (req, res) => {
  const { buffer, filename } = await reportService.generateMonthlyExcelReport(
    req.workspaceId,
    req.user.id,
    req.query
  );

  res.setHeader(
    'Content-Type',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
  );
  res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);

  return res.send(buffer);
};