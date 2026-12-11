import jwt from 'jsonwebtoken';
import prisma from '../config/database.js';
import { env } from '../config/env.js';
import { HTTP_STATUS } from '../constants/httpStatus.js';
import { MESSAGES } from '../constants/messages.js';
import { ApiError } from '../utils/apiError.js';

export const authenticate = async (req, res, next) => {
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    throw new ApiError(HTTP_STATUS.UNAUTHORIZED, MESSAGES.TOKEN_MISSING);
  }

  const token = authHeader.split(' ')[1];

  try {
    const decoded = jwt.verify(token, env.jwtSecret);

    // Cek apakah token sudah pernah di-logout (ada di blacklist)
    const isBlacklisted = await prisma.blacklistedToken.findUnique({
      where: { token },
      select: { id: true },
    });

    if (isBlacklisted) {
      throw new ApiError(HTTP_STATUS.UNAUTHORIZED, 'Token has been revoked. Please login again.');
    }

    req.user = decoded;
    req.token = token;
    req.tokenExp = decoded.exp; // Unix timestamp (detik)
    next();
  } catch (err) {
    if (err instanceof ApiError) throw err;

    if (err.name === 'TokenExpiredError') {
      throw new ApiError(HTTP_STATUS.UNAUTHORIZED, MESSAGES.TOKEN_EXPIRED);
    }
    throw new ApiError(HTTP_STATUS.UNAUTHORIZED, MESSAGES.TOKEN_INVALID);
  }
};