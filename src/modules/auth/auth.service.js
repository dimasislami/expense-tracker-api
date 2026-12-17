import crypto from 'node:crypto';
import bcrypt from 'bcrypt';
import prisma from '../../config/database.js';
import { env } from '../../config/env.js';
import { HTTP_STATUS } from '../../constants/httpStatus.js';
import { MESSAGES } from '../../constants/messages.js';
import { ApiError } from '../../utils/apiError.js';
import { generateToken } from '../../utils/jwt.js';

const SALT_ROUNDS = 10;

// Helper agar passwordHash tidak pernah ikut terkirim ke response
const sanitizeUser = (user) => {
  const { passwordHash, ...safeUser } = user;
  return safeUser;
};

export const registerUser = async ({ email, password, name, currency = 'IDR' }) => {
  const errors = {};
  if (!name) errors.name = 'Name is required.';
  if (!email) errors.email = 'Email is required.';
  if (!password) errors.password = 'Password is required.';

  if (Object.keys(errors).length > 0) {
    throw new ApiError(HTTP_STATUS.BAD_REQUEST, MESSAGES.INVALID_INPUT, errors);
  }

  const normalizedEmail = email.toLowerCase().trim();
  const trimmedName = name.trim();

  const existingUser = await prisma.user.findUnique({
    where: { email: normalizedEmail },
  });

  if (existingUser) {
    throw new ApiError(HTTP_STATUS.CONFLICT, MESSAGES.DUPLICATE_ENTRY, {
      email: 'Email is already registered.',
    });
  }

  const passwordHash = await bcrypt.hash(password, SALT_ROUNDS);
  const userId = crypto.randomUUID(); // Generate UUID lebih dulu untuk audit trail created_by

  const newUser = await prisma.user.create({
    data: {
      id: userId,
      email: normalizedEmail,
      passwordHash,
      name: trimmedName,
      currency: currency.toUpperCase(),
      created_by: userId,
    },
  });

  return sanitizeUser(newUser);
};

export const loginUser = async ({ email, password }) => {
  const errors = {};
  if (!email) errors.email = 'Email is required.';
  if (!password) errors.password = 'Password is required.';

  if (Object.keys(errors).length > 0) {
    throw new ApiError(HTTP_STATUS.BAD_REQUEST, MESSAGES.INVALID_INPUT, errors);
  }

  const user = await prisma.user.findUnique({
    where: { email: email.toLowerCase().trim() },
    include: {
      memberships: {
        include: {
          workspace: {
            select: {
              id: true,
              name: true,
              description: true,
            },
          },
        },
        orderBy: { created_at: 'asc' },
      },
    },
  });

  if (!user) {
    throw new ApiError(HTTP_STATUS.NOT_FOUND, MESSAGES.NOT_FOUND);
  }

  const isPasswordValid = await bcrypt.compare(password, user.passwordHash);
  if (!isPasswordValid) {
    throw new ApiError(HTTP_STATUS.UNAUTHORIZED, MESSAGES.PASSWORD_WRONG, {
      password: 'The password you entered is incorrect.',
    });
  }

  const token = generateToken({ id: user.id, email: user.email });

  const { memberships, ...userData } = user;
  const workspaces = memberships.map((m) => ({
    id: m.workspace.id,
    name: m.workspace.name,
    description: m.workspace.description,
    role: m.role, // 'OWNER' | 'EDITOR' | 'VIEWER'
  }));

  return {
    user: sanitizeUser(userData),
    workspaces,
    token,
    expiresIn: env.jwtExpiresIn,
  };
};

export const getUserProfile = async (userId) => {
    const user = await prisma.user.findUnique({
        where: { id: userId },
    });

    if (!user) {
        throw new ApiError(HTTP_STATUS.NOT_FOUND, MESSAGES.NOT_FOUND);
    }

    return sanitizeUser(user);
};

export const updateUserProfile = async (userId, { name, currency }) => {

    const user = await prisma.user.findUnique({
        where: { id: userId },
    });

    if (!user) {
        throw new ApiError(HTTP_STATUS.NOT_FOUND, MESSAGES.NOT_FOUND);
    }

    const dataToUpdate = {
        updated_at: new Date(),
        updated_by: userId,
    };

    if (name) dataToUpdate.name = name.trim();
    if (currency) dataToUpdate.currency = currency.toUpperCase();

    const updatedUser = await prisma.user.update({
        where: { id: userId },
        data: dataToUpdate,
    });

    return sanitizeUser(updatedUser);
};

export const logoutUser = async (userId, token, tokenExp) => {
  if (!userId || !token) {
    throw new ApiError(HTTP_STATUS.BAD_REQUEST, MESSAGES.INVALID_INPUT);
  }

  const expiresAt = tokenExp
    ? new Date(tokenExp * 1000)
    : new Date(Date.now() + 24 * 60 * 60 * 1000);

  await prisma.$transaction([
    // 1. Masukkan token aktif beserta pemiliknya (user_id) ke blacklist
    prisma.blacklistedToken.upsert({
      where: { token },
      update: {},
      create: {
        user_id: userId,
        token,
        expires_at: expiresAt,
      },
    }),
    // 2. Bersihkan otomatis token blacklist lama yang sudah expired
    prisma.blacklistedToken.deleteMany({
      where: {
        expires_at: { lt: new Date() },
      },
    }),
  ]);
};