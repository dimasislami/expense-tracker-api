import crypto from 'node:crypto';
import bcrypt from 'bcrypt';
import prisma from '../../config/database.js';
import { env } from '../../config/env.js';
import { HTTP_STATUS } from '../../constants/httpStatus.js';
import { MESSAGES } from '../../constants/messages.js';
import { ApiError } from '../../utils/apiError.js';
import { generateToken } from '../../utils/jwt.js';
import { formatJakartaISO } from '../../utils/date.js';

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

    const existingUser = await prisma.user.findUnique({
        where: { email: email.toLowerCase().trim() },
    });

    if (existingUser) {
        throw new ApiError(HTTP_STATUS.CONFLICT, MESSAGES.DUPLICATE_ENTRY, {
            email: 'Email is already registered.',
        });
    }

    const passwordHash = await bcrypt.hash(password, SALT_ROUNDS);
    const userId = crypto.randomUUID(); // Generate UUID lebih dulu untuk mengisi createdBy

    const newUser = await prisma.user.create({
        data: {
        id: userId,
        email: email.toLowerCase().trim(),
        passwordHash,
        name: name.trim(),
        currency: currency.toUpperCase(),
        created_by: userId, // Self-created saat registrasi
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

    return {
        user: sanitizeUser(user),
        token: token,
        expiresIn: env.jwtExpiresIn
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

export const logoutUser = async (token, tokenExp) => {
  const expiresAt = tokenExp
    ? formatJakartaISO(new Date(tokenExp * 1000))
    : formatJakartaISO(new Date(Date.now() + 24 * 60 * 60 * 1000));

  await prisma.$transaction([
    // 1. Masukkan token aktif ke blacklist
    prisma.blacklistedToken.upsert({
      where: { token },
      update: {},
      create: {
        token,
        expires_at: expiresAt,
      },
    }),
    // 2. Bersihkan otomatis token blacklist lama yang memang sudah expired
    prisma.blacklistedToken.deleteMany({
      where: {
        expires_at: { lt: formatJakartaISO() },
      },
    }),
  ]);
};