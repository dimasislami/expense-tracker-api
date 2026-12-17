import { HTTP_STATUS } from '../constants/httpStatus.js';
import { MESSAGES } from '../constants/messages.js';
import { ApiError } from '../utils/apiError.js';

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

/**
 * Validasi body request berdasarkan aturan sederhana
 * Contoh: { name: ['required'], balance: ['numeric'], type: ['in:CASH,BANK,EWALLET'] }
 */
export const validateBody = (rules) => (req, res, next) => {
  const body = req.body || {};
  const errors = {};

  for (const [field, fieldRules] of Object.entries(rules)) {
    const value = body[field];

    for (const rule of fieldRules) {
      if (rule === 'required' && (value === undefined || value === null || `${value}`.trim() === '')) {
        errors[field] = `${field} is required.`;
        break;
      }

      if (value !== undefined && value !== null && `${value}`.trim() !== '') {
        if (rule === 'uuid' && !UUID_REGEX.test(`${value}`.trim())) {
          errors[field] = `${field} must be a valid UUID.`;
          break;
        }

        if (rule === 'email' && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) {
          errors[field] = `${field} must be a valid email address.`;
          break;
        }

        if (rule.startsWith('min:')) {
          const minLen = Number(rule.split(':')[1]);
          if (`${value}`.length < minLen) {
            errors[field] = `${field} must be at least ${minLen} characters.`;
            break;
          }
        }

        if (rule === 'numeric' && Number.isNaN(Number(value))) {
          errors[field] = `${field} must be a valid number.`;
          break;
        }

        if (rule.startsWith('in:')) {
          const allowed = rule.split(':')[1].split(',');
          if (!allowed.includes(`${value}`.toUpperCase().trim())) {
            errors[field] = `${field} must be one of: ${allowed.join(', ')}.`;
            break;
          }
        }
      }
    }
  }

  if (Object.keys(errors).length > 0) {
    throw new ApiError(HTTP_STATUS.UNPROCESSABLE_ENTITY, MESSAGES.INVALID_INPUT, errors);
  }

  next();
};