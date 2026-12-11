import prisma from '../../config/database.js';
import { HTTP_STATUS } from '../../constants/httpStatus.js';
import { MESSAGES } from '../../constants/messages.js';
import { ApiError } from '../../utils/apiError.js';
import { getPaginationParams, buildPaginationMeta } from '../../utils/pagination.js';

const ALLOWED_TYPES = ['CASH', 'BANK', 'E-WALLET', 'CREDIT_CARD', 'INVESTMENT'];

export const createWallet = async (userId, { name, type = 'CASH', balance = 0 }) => {
  const normalizedType = type.toUpperCase().trim();

  if (!ALLOWED_TYPES.includes(normalizedType)) {
    throw new ApiError(HTTP_STATUS.UNPROCESSABLE_ENTITY, MESSAGES.INVALID_INPUT, {
      type: `Wallet type must be one of: ${ALLOWED_TYPES.join(', ')}.`,
    });
  }

  const walletIsExist = await prisma.wallet.findFirst({
    where: {
      name: name.toUpperCase().trim(),
      type: normalizedType,
      user_id: userId, // Memastikan dompet benar-benar milik user yang login
    },
  });

  if (walletIsExist) {
    throw new ApiError(HTTP_STATUS.CONFLICT, MESSAGES.DUPLICATE_ENTRY);
  }

  return prisma.wallet.create({
    data: {
      user_id: userId,
      name: name.toUpperCase().trim(),
      type: normalizedType,
      balance: Number(balance),
      created_by: userId,
    },
  });
};

export const getUserWallets = async (userId, query = {}) => {
  const { page, limit, skip } = getPaginationParams(query);
  const where = { user_id: userId };

  // Opsional: dukung filter pencarian nama & tipe dompet via query param
  if (query.search) {
    where.name = { contains: query.search.trim(), mode: 'insensitive' };
  }
  if (query.type) {
    where.type = query.type.toUpperCase().trim();
  }

  const [wallets, totalItems, balanceAggregate] = await prisma.$transaction([
    prisma.wallet.findMany({
      where,
      orderBy: { created_at: 'asc' },
      skip,
      take: limit,
    }),
    prisma.wallet.count({ where }),
    prisma.wallet.aggregate({
      where: { user_id: userId }, // Total saldo keseluruhan milik user
      _sum: { balance: true },
    }),
  ]);

  return {
    total_balance: Number(balanceAggregate._sum.balance || 0),
    wallets,
    pagination: buildPaginationMeta({ totalItems, page, limit }),
  };
};

export const getWalletById = async (userId, walletId) => {
  const wallet = await prisma.wallet.findFirst({
    where: {
      id: walletId,
      user_id: userId, // Memastikan dompet benar-benar milik user yang login
    },
  });

  if (!wallet) {
    throw new ApiError(HTTP_STATUS.NOT_FOUND, MESSAGES.NOT_FOUND);
  }

  return wallet;
};

export const updateWallet = async (userId, walletId, { name, type, balance }) => {
  await getWalletById(userId, walletId);

  const dataToUpdate = {
    updated_at: new Date(),
    updated_by: userId,
  };

  if (name !== undefined) {
    dataToUpdate.name = name.toUpperCase().trim();
  }

  if (type !== undefined) {
    const normalizedType = type.toUpperCase().trim();
    if (!ALLOWED_TYPES.includes(normalizedType)) {
      throw new ApiError(HTTP_STATUS.UNPROCESSABLE_ENTITY, MESSAGES.INVALID_INPUT, {
        type: `Wallet type must be one of: ${ALLOWED_TYPES.join(', ')}.`,
      });
    }
    dataToUpdate.type = normalizedType;
  }

  if (balance !== undefined) {
    if (Number.isNaN(Number(balance))) {
      throw new ApiError(HTTP_STATUS.UNPROCESSABLE_ENTITY, MESSAGES.INVALID_INPUT, {
        balance: 'Balance must be a valid number.',
      });
    }
    dataToUpdate.balance = Number(balance);
  }

  return prisma.wallet.update({
    where: { id: walletId },
    data: dataToUpdate,
  });
};

export const deleteWallet = async (userId, walletId) => {
  await getWalletById(userId, walletId);

  await prisma.wallet.delete({
    where: { id: walletId },
  });
};