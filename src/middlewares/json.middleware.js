import { HTTP_STATUS } from '../constants/httpStatus.js';
import { MESSAGES } from '../constants/messages.js';
import { ApiError } from '../utils/apiError.js';

const BODY_METHODS = new Set(['POST', 'PUT', 'PATCH']);

function acceptsApplicationJson(acceptHeader = '') {
  return acceptHeader
    .split(',')
    .map((part) => part.split(';')[0].trim().toLowerCase())
    .filter(Boolean)
    .some(
      (type) =>
        type === 'application/json' ||
        type === '*/*' ||
        (type.startsWith('application/') && type.endsWith('+json'))
    );
}

/**
 * Memastikan request menyertakan Accept: application/json (kecuali endpoint download file)
 * dan jika request membawa body, Content-Type harus application/json.
 */
export const validateJsonHeaders = (req, res, next) => {
  // Kecualikan preflight CORS & endpoint export/download file binary
  if (req.method === 'OPTIONS' || req.path.includes('/export/')) {
    return next();
  }

  if (!acceptsApplicationJson(req.headers.accept)) {
    throw new ApiError(
      HTTP_STATUS.NOT_ACCEPTABLE,
      'Not acceptable. Accept header must include application/json.',
      { accept: 'Accept header must include application/json.' }
    );
  }

  const hasBodyContent =
    Number(req.headers['content-length']) > 0 ||
    Boolean(req.headers['transfer-encoding']);

  // Wajibkan Content-Type: application/json hanya jika benar-benar ada body atau header Content-Type dikirim
  if ((hasBodyContent || Boolean(req.headers['content-type'])) && !req.is('application/json')) {
    throw new ApiError(
      HTTP_STATUS.UNSUPPORTED_MEDIA_TYPE,
      'Unsupported media type. Content-Type must be application/json.',
      { content_type: 'Content-Type header must be application/json.' }
    );
  }

  next();
};

/**
 * Memastikan req.body pada POST/PUT/PATCH berupa JSON object (jika body dikirim).
 */
export const validateJsonBody = (req, res, next) => {
  const hasBodyContent =
    Number(req.headers['content-length']) > 0 ||
    Boolean(req.headers['transfer-encoding']);

  if (
    BODY_METHODS.has(req.method) &&
    hasBodyContent &&
    (req.body === null || typeof req.body !== 'object' || Array.isArray(req.body))
  ) {
    throw new ApiError(HTTP_STATUS.BAD_REQUEST, MESSAGES.INVALID_INPUT, {
      body: 'Request body must be a valid JSON object.',
    });
  }

  next();
};