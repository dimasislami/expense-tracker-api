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
        (type.startsWith('application/') && type.endsWith('+json'))
    );
}

/**
 * Memastikan setiap request menyertakan Accept: application/json
 * dan request yang membawa body (atau method POST/PUT/PATCH) menggunakan Content-Type: application/json.
 */
export const validateJsonHeaders = (req, res, next) => {
  if (!acceptsApplicationJson(req.headers.accept)) {
    throw new ApiError(
      HTTP_STATUS.NOT_ACCEPTABLE,
      'Not acceptable. Accept header must include application/json.',
      { accept: 'Accept header must include application/json.' }
    );
  }

  const hasBodySignal =
    BODY_METHODS.has(req.method) ||
    Number(req.headers['content-length']) > 0 ||
    Boolean(req.headers['transfer-encoding']) ||
    Boolean(req.headers['content-type']);

  if (hasBodySignal && !req.is('application/json')) {
    throw new ApiError(
      HTTP_STATUS.UNSUPPORTED_MEDIA_TYPE,
      'Unsupported media type. Content-Type must be application/json.',
      { content_type: 'Content-Type header must be application/json.' }
    );
  }

  next();
};

/**
 * Memastikan req.body pada POST/PUT/PATCH berupa JSON object (bukan null, array, atau primitif).
 */
export const validateJsonBody = (req, res, next) => {
  if (
    BODY_METHODS.has(req.method) &&
    (req.body === null || typeof req.body !== 'object' || Array.isArray(req.body))
  ) {
    throw new ApiError(HTTP_STATUS.BAD_REQUEST, MESSAGES.INVALID_INPUT, {
      body: 'Request body must be a valid JSON object.',
    });
  }

  next();
};
