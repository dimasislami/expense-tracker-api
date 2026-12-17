import { HTTP_STATUS } from '../constants/httpStatus.js';
import { MESSAGES } from '../constants/messages.js';
import { ApiError } from '../utils/apiError.js';
import { responser } from '../utils/apiResponse.js';
import { logger } from '../utils/logger.js';

export const errorHandler = (err, req, res, next) => {
  // 1. Error bisnis / validasi terkontrol (ApiError) -> langsung kirim ke client
  if (err instanceof ApiError) {
    return responser({
      res,
      statusCode: err.statusCode,
      message: err.message,
      errors: err.errors,
    });
  }

  // 1b. Body JSON rusak / tidak valid secara sintaks dari express.json()
  if (
    err?.type === 'entity.parse.failed' ||
    (err instanceof SyntaxError && err.status === 400 && 'body' in err)
  ) {
    return responser({
      res,
      statusCode: HTTP_STATUS.BAD_REQUEST,
      message: MESSAGES.INVALID_INPUT,
      errors: { body: 'Malformed JSON payload.' },
    });
  }

  // 2. Tangani error constraint unik Prisma (P2002) & record not found (P2025) jika lolos
  if (err?.code === 'P2002') {
    return responser({
      res,
      statusCode: HTTP_STATUS.CONFLICT,
      message: MESSAGES.DUPLICATE_ENTRY,
    });
  }

  if (err?.code === 'P2003') {
    return responser({
      res,
      statusCode: HTTP_STATUS.CONFLICT,
      message: 'Cannot modify or delete data because it is still referenced by related records.',
    });
  }

  if (err?.code === 'P2023') {
    return responser({
      res,
      statusCode: HTTP_STATUS.BAD_REQUEST,
      message: MESSAGES.INVALID_INPUT,
    });
  }

  if (err?.code === 'P2025') {
    return responser({
      res,
      statusCode: HTTP_STATUS.NOT_FOUND,
      message: MESSAGES.NOT_FOUND,
    });
  }

  // 3. Semua error SQL / Prisma Validation / Internal Error lainnya:
  //    Catat detailnya ke logs/error-YYYY-MM-DD.log, kirim hanya log_id ke client
  const logId = logger.error(err, req);

  return responser({
    res,
    statusCode: HTTP_STATUS.INTERNAL_SERVER_ERROR,
    message: `Internal server error. Reference Log ID: ${logId}`,
    errors: {
      log_id: logId,
    },
  });
};