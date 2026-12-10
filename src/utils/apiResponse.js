import { HTTP_STATUS } from '../constants/httpStatus.js';
import { MESSAGES } from '../constants/messages.js';

function responser(params) {
  const isSuccess =
    params.statusCode >= HTTP_STATUS.OK && params.statusCode < 300;

  return params.res.status(params.statusCode).json({
    status: isSuccess ? MESSAGES.STATUS_SUCCESS : MESSAGES.STATUS_FAILED,
    message: params.message,
    errors: params.errors || null,
    data: params.data || null,
  });
}

function getErrorMessage(err) {
  if (err instanceof Error) return err.message;
  if (typeof err === 'string') return err;
  return JSON.stringify(err);
}

export { responser, getErrorMessage };