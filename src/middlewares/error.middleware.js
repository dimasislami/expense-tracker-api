import { HTTP_STATUS } from '../constants/httpStatus.js';
import { MESSAGES } from '../constants/messages.js';
import { responser, getErrorMessage } from '../utils/apiResponse.js';

export const errorHandler = (err, req, res, next) => {
  // Prisma Unique Constraint Violation
  if (err.code === 'P2002') {
    return responser({
      res,
      statusCode: HTTP_STATUS.CONFLICT,
      message: MESSAGES.DUPLICATE_ENTRY,
    });
  }

  // Prisma Record Not Found
  if (err.code === 'P2025') {
    return responser({
      res,
      statusCode: HTTP_STATUS.NOT_FOUND,
      message: MESSAGES.NOT_FOUND,
    });
  }

  // Prisma Foreign Key Constraint
  if (err.code === 'P2003') {
    return responser({
      res,
      statusCode: HTTP_STATUS.BAD_REQUEST,
      message: MESSAGES.INVALID_INPUT,
    });
  }

  const statusCode = err.statusCode || HTTP_STATUS.INTERNAL_SERVER_ERROR;

  return responser({
    res,
    statusCode,
    message: getErrorMessage(err) || MESSAGES.SERVER_ERROR,
    errors: err.errors || null,
  });
};