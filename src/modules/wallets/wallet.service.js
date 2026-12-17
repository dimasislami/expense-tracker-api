import prisma from '../../config/database.js';
import { HTTP_STATUS } from '../../constants/httpStatus.js';
import { MESSAGES } from '../../constants/messages.js';
import { ApiError } from '../../utils/apiError.js';
import { getPaginationParams, buildPaginationMeta } from '../../utils/pagination.js';

const ALLOWED_TYPES = ['CASH', 'BANK', 'EWALLET', 'INVESTMENT'];

export const createWallet = async (workspaceId, userId, { name, type = 'CASH', balance = 0 }) => {
  const normalizedName = name.toUpperCase().trim();
  const normalizedType = type.toUpperCase().trim();

  const numericBalance = Number(balance);

  if (Number.isNaN(numericBalance)) {
    throw new ApiError(HTTP_STATUS.UNPROCESSABLE_ENTITY, MESSAGES.INVALID_INPUT, {
      balance: 'Balance must be a valid number.',
    });
  }

  if (!ALLOWED_TYPES.includes(normalizedType)) {
    throw new ApiError(HTTP_STATUS.UNPROCESSABLE_ENTITY, MESSAGES.INVALID_INPUT, {
      type: `Wallet type must be one of: ${ALLOWED_TYPES.join(', ')}.`,
    });
  }

  const walletIsExist = await prisma.wallet.findFirst({
    where: {
      name: normalizedName,
      type: normalizedType,
      workspace_id: workspaceId,
    },
  });

  if (walletIsExist) {
    throw new ApiError(HTTP_STATUS.CONFLICT, MESSAGES.DUPLICATE_ENTRY, {
      name: `Wallet "${normalizedName}" (${normalizedType}) already exists in this workspace.`,
    });
  }

  return prisma.wallet.create({
    data: {
      workspace_id: workspaceId,
      name: normalizedName,
      type: normalizedType,
      balance: numericBalance,
      created_by: userId,
    },
  });
};

export const getWorkspaceWallets = async (workspaceId, query = {}) => {
  const { page, limit, skip } = getPaginationParams(query);
  const where = { workspace_id: workspaceId };

  if (query.search) {
    where.name = { contains: query.search.trim(), mode: 'insensitive' };
  }
  if (query.type) {
    const normalizedType = query.type.toUpperCase().trim();
    const numericBalance = Number(balance);

  if (Number.isNaN(numericBalance)) {
    throw new ApiError(HTTP_STATUS.UNPROCESSABLE_ENTITY, MESSAGES.INVALID_INPUT, {
      balance: 'Balance must be a valid number.',
    });
  }

  if (!ALLOWED_TYPES.includes(normalizedType)) {
      throw new ApiError(HTTP_STATUS.UNPROCESSABLE_ENTITY, MESSAGES.INVALID_INPUT, {
        type: `Wallet type must be one of: ${ALLOWED_TYPES.join(', ')}.`,
      });
    }
    where.type = normalizedType;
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
      where: { workspace_id: workspaceId },
      _sum: { balance: true },
    }),
  ]);

  return {
    total_balance: Number(balanceAggregate._sum.balance || 0),
    wallets,
    pagination: buildPaginationMeta({ totalItems, page, limit }),
  };
};

export const getWalletById = async (workspaceId, walletId) => {
  const wallet = await prisma.wallet.findFirst({
    where: {
      id: walletId,
      workspace_id: workspaceId,
    },
  });

  if (!wallet) {
    throw new ApiError(HTTP_STATUS.NOT_FOUND, MESSAGES.NOT_FOUND);
  }

  return wallet;
};

export const updateWallet = async (workspaceId, userId, walletId, { name, type, balance }) => {
  const currentWallet = await getWalletById(workspaceId, walletId);

  if (name !== undefined && !String(name).trim()) {
    throw new ApiError(HTTP_STATUS.UNPROCESSABLE_ENTITY, MESSAGES.INVALID_INPUT, {
      name: 'Wallet name cannot be empty.',
    });
  }

  const nextName = name !== undefined ? name.toUpperCase().trim() : currentWallet.name;
  const nextType = type !== undefined ? type.toUpperCase().trim() : currentWallet.type;

  if (!ALLOWED_TYPES.includes(nextType)) {
    throw new ApiError(HTTP_STATUS.UNPROCESSABLE_ENTITY, MESSAGES.INVALID_INPUT, {
      type: `Wallet type must be one of: ${ALLOWED_TYPES.join(', ')}.`,
    });
  }

  // Cek duplikasi nama + tipe di dalam workspace yang sama jika berubah
  if (name !== undefined || type !== undefined) {
    const duplicate = await prisma.wallet.findFirst({
      where: {
        workspace_id: workspaceId,
        name: nextName,
        type: nextType,
        NOT: { id: walletId },
      },
      select: { id: true },
    });

    if (duplicate) {
      throw new ApiError(HTTP_STATUS.CONFLICT, MESSAGES.DUPLICATE_ENTRY, {
        name: `Wallet "${nextName}" (${nextType}) already exists in this workspace.`,
      });
    }
  }

  const dataToUpdate = {
    updated_at: new Date(),
    updated_by: userId,
  };

  if (name !== undefined) dataToUpdate.name = nextName;
  if (type !== undefined) dataToUpdate.type = nextType;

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

export const deleteWallet = async (workspaceId, walletId) => {
  await getWalletById(workspaceId, walletId);

  await prisma.wallet.delete({
    where: { id: walletId },
  });
};