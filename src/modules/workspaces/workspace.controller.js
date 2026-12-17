import { HTTP_STATUS } from '../../constants/httpStatus.js';
import { MESSAGES } from '../../constants/messages.js';
import { responser } from '../../utils/apiResponse.js';
import * as workspaceService from './workspace.service.js';

export const create = async (req, res) => {
  const workspace = await workspaceService.createWorkspace(req.user.id, req.body);

  return responser({
    res,
    statusCode: HTTP_STATUS.CREATED,
    message: MESSAGES.CREATE_SUCCESS,
    data: workspace,
  });
};

export const getAll = async (req, res) => {
  const result = await workspaceService.getUserWorkspaces(req.user.id, req.query);

  return responser({
    res,
    statusCode: HTTP_STATUS.OK,
    message: MESSAGES.RETRIEVE_SUCCESS,
    data: result,
  });
};

export const getMembers = async (req, res) => {
  const members = await workspaceService.getWorkspaceMembers(req.params.id, req.user.id);

  return responser({
    res,
    statusCode: HTTP_STATUS.OK,
    message: MESSAGES.RETRIEVE_SUCCESS,
    data: members,
  });
};

export const inviteMember = async (req, res) => {
  const member = await workspaceService.inviteOrUpdateMember(
    req.params.id,
    req.user.id,
    req.body
  );

  return responser({
    res,
    statusCode: HTTP_STATUS.CREATED,
    message: MESSAGES.CREATE_SUCCESS,
    data: member,
  });
};

export const removeMember = async (req, res) => {
  await workspaceService.removeMember(req.params.id, req.user.id, req.params.userId);

  return responser({
    res,
    statusCode: HTTP_STATUS.OK,
    message: MESSAGES.DELETE_SUCCESS,
  });
};