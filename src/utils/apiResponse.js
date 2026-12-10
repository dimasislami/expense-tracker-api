import { HTTP_STATUS } from '../constants/httpStatus.js';
import { MESSAGES } from '../constants/messages.js';
import { formatJakartaISO } from './date.js';

function serializeDates(value) {
  if (value === null || typeof value !== 'object') {
    return value;
  }

  if (value instanceof Date) {
    return Number.isNaN(value.getTime()) ? null : formatJakartaISO(value);
  }

  if (Array.isArray(value)) {
    return value.map(serializeDates);
  }

  // Hanya telusuri plain object agar instance khusus (mis. Prisma Decimal) tetap memakai toJSON bawaannya
  const proto = Object.getPrototypeOf(value);
  if (proto !== Object.prototype && proto !== null) {
    return value;
  }

  return Object.fromEntries(
    Object.entries(value).map(([key, val]) => [key, serializeDates(val)])
  );
}

function responser(params) {
  const isSuccess =
    params.statusCode >= HTTP_STATUS.OK && params.statusCode < 300;

  return params.res.status(params.statusCode).json({
    status: isSuccess ? MESSAGES.STATUS_SUCCESS : MESSAGES.STATUS_FAILED,
    message: params.message,
    errors: params.errors || null,
    data: serializeDates(params.data || null),
  });
}

function getErrorMessage(err) {
  if (err instanceof Error) return err.message;
  if (typeof err === 'string') return err;
  return JSON.stringify(err);
}

export { responser, getErrorMessage };