import { HTTP_STATUS } from '../../constants/httpStatus.js';
import { MESSAGES } from '../../constants/messages.js';
import { responser } from '../../utils/apiResponse.js';
import * as authService from './auth.service.js';

export const register = async (req, res) => {
  const result = await authService.registerUser(req.body);

  return responser({
    res,
    statusCode: HTTP_STATUS.CREATED,
    message: MESSAGES.CREATE_SUCCESS,
    data: result,
  });
};

export const login = async (req, res) => {
  const result = await authService.loginUser(req.body);

  return responser({
    res,
    statusCode: HTTP_STATUS.OK,
    message: 'Login successful.',
    data: result,
  });
};

export const getMe = async (req, res) => {
  const user = await authService.getUserProfile(req.user.id);

  return responser({
    res,
    statusCode: HTTP_STATUS.OK,
    message: MESSAGES.RETRIEVE_SUCCESS,
    data: user,
  });
};

export const updateMe = async (req, res) => {
  const user = await authService.updateUserProfile(req.user.id, req.body);

  return responser({
    res,
    statusCode: HTTP_STATUS.OK,
    message: MESSAGES.UPDATE_SUCCESS,
    data: user,
  });
};

export const logout = async (req, res) => {
  await authService.logoutUser(req.token, req.tokenExp);

  return responser({
    res,
    statusCode: HTTP_STATUS.OK,
    message: 'Logged out successfully.',
  });
};