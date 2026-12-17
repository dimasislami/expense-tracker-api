import { HTTP_STATUS } from '../../constants/httpStatus.js';
import { MESSAGES } from '../../constants/messages.js';
import { responser } from '../../utils/apiResponse.js';
import * as budgetService from './budget.service.js';

export const create = async (req, res) => {
  const budget = await budgetService.createBudget(
    req.workspaceId,
    req.user.id,
    req.body
  );

  return responser({
    res,
    statusCode: HTTP_STATUS.CREATED,
    message: MESSAGES.CREATE_SUCCESS,
    data: budget,
  });
};

export const getAll = async (req, res) => {
  const result = await budgetService.getWorkspaceBudgets(req.workspaceId, req.query);

  return responser({
    res,
    statusCode: HTTP_STATUS.OK,
    message: MESSAGES.RETRIEVE_SUCCESS,
    data: result,
  });
};

export const getById = async (req, res) => {
  const budget = await budgetService.getBudgetById(req.workspaceId, req.params.id);

  return responser({
    res,
    statusCode: HTTP_STATUS.OK,
    message: MESSAGES.RETRIEVE_SUCCESS,
    data: budget,
  });
};

export const update = async (req, res) => {
  const budget = await budgetService.updateBudget(
    req.workspaceId,
    req.user.id,
    req.params.id,
    req.body
  );

  return responser({
    res,
    statusCode: HTTP_STATUS.OK,
    message: MESSAGES.UPDATE_SUCCESS,
    data: budget,
  });
};

export const remove = async (req, res) => {
  await budgetService.deleteBudget(req.workspaceId, req.params.id);

  return responser({
    res,
    statusCode: HTTP_STATUS.OK,
    message: MESSAGES.DELETE_SUCCESS,
  });
};