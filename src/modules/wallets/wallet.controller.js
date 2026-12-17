import { HTTP_STATUS } from '../../constants/httpStatus.js';
import { MESSAGES } from '../../constants/messages.js';
import { responser } from '../../utils/apiResponse.js';
import * as walletService from './wallet.service.js';

export const create = async (req, res) => {
  const wallet = await walletService.createWallet(
    req.workspaceId,
    req.user.id,
    req.body
  );

  return responser({
    res,
    statusCode: HTTP_STATUS.CREATED,
    message: MESSAGES.CREATE_SUCCESS,
    data: wallet,
  });
};

export const getAll = async (req, res) => {
  const result = await walletService.getWorkspaceWallets(req.workspaceId, req.query);

  return responser({
    res,
    statusCode: HTTP_STATUS.OK,
    message: MESSAGES.RETRIEVE_SUCCESS,
    data: result,
  });
};

export const getById = async (req, res) => {
  const wallet = await walletService.getWalletById(req.workspaceId, req.params.id);

  return responser({
    res,
    statusCode: HTTP_STATUS.OK,
    message: MESSAGES.RETRIEVE_SUCCESS,
    data: wallet,
  });
};

export const update = async (req, res) => {
  const wallet = await walletService.updateWallet(
    req.workspaceId,
    req.user.id,
    req.params.id,
    req.body
  );

  return responser({
    res,
    statusCode: HTTP_STATUS.OK,
    message: MESSAGES.UPDATE_SUCCESS,
    data: wallet,
  });
};

export const remove = async (req, res) => {
  await walletService.deleteWallet(req.workspaceId, req.params.id);

  return responser({
    res,
    statusCode: HTTP_STATUS.OK,
    message: MESSAGES.DELETE_SUCCESS,
  });
};