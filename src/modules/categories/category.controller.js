import { HTTP_STATUS } from '../../constants/httpStatus.js';
import { MESSAGES } from '../../constants/messages.js';
import { responser } from '../../utils/apiResponse.js';
import * as categoryService from './category.service.js';

export const create = async (req, res) => {
  const category = await categoryService.createCategory(
    req.workspaceId,
    req.user.id,
    req.body
  );

  return responser({
    res,
    statusCode: HTTP_STATUS.CREATED,
    message: MESSAGES.CREATE_SUCCESS,
    data: category,
  });
};

export const getAll = async (req, res) => {
  const result = await categoryService.getWorkspaceCategories(req.workspaceId, req.query);

  return responser({
    res,
    statusCode: HTTP_STATUS.OK,
    message: MESSAGES.RETRIEVE_SUCCESS,
    data: result,
  });
};

export const getById = async (req, res) => {
  const category = await categoryService.getCategoryById(req.workspaceId, req.params.id);

  return responser({
    res,
    statusCode: HTTP_STATUS.OK,
    message: MESSAGES.RETRIEVE_SUCCESS,
    data: category,
  });
};

export const update = async (req, res) => {
  const category = await categoryService.updateCategory(
    req.workspaceId,
    req.user.id,
    req.params.id,
    req.body
  );

  return responser({
    res,
    statusCode: HTTP_STATUS.OK,
    message: MESSAGES.UPDATE_SUCCESS,
    data: category,
  });
};

export const remove = async (req, res) => {
  await categoryService.deleteCategory(req.workspaceId, req.params.id);

  return responser({
    res,
    statusCode: HTTP_STATUS.OK,
    message: MESSAGES.DELETE_SUCCESS,
  });
};