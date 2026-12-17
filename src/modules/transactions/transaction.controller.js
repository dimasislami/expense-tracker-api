import { HTTP_STATUS } from '../../constants/httpStatus.js';
import { MESSAGES } from '../../constants/messages.js';
import { responser } from '../../utils/apiResponse.js';
import * as transactionService from './transaction.service.js';

export const create = async (req, res) => {
  const transaction = await transactionService.createTransaction(
    req.workspaceId,
    req.user.id,
    req.body
  );

  return responser({
    res,
    statusCode: HTTP_STATUS.CREATED,
    message: MESSAGES.CREATE_SUCCESS,
    data: transaction,
  });
};

export const getAll = async (req, res) => {
  const result = await transactionService.getWorkspaceTransactions(req.workspaceId, req.query);

  return responser({
    res,
    statusCode: HTTP_STATUS.OK,
    message: MESSAGES.RETRIEVE_SUCCESS,
    data: result,
  });
};

export const getById = async (req, res) => {
  const transaction = await transactionService.getTransactionById(
    req.workspaceId,
    req.params.id
  );

  return responser({
    res,
    statusCode: HTTP_STATUS.OK,
    message: MESSAGES.RETRIEVE_SUCCESS,
    data: transaction,
  });
};

export const update = async (req, res) => {
  const transaction = await transactionService.updateTransaction(
    req.workspaceId,
    req.user.id,
    req.params.id,
    req.body
  );

  return responser({
    res,
    statusCode: HTTP_STATUS.OK,
    message: MESSAGES.UPDATE_SUCCESS,
    data: transaction,
  });
};

export const remove = async (req, res) => {
  await transactionService.deleteTransaction(
    req.workspaceId,
    req.user.id,
    req.params.id
  );

  return responser({
    res,
    statusCode: HTTP_STATUS.OK,
    message: MESSAGES.DELETE_SUCCESS,
  });
};