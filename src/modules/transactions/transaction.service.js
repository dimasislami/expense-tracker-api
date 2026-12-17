import prisma from '../../config/database.js';
import { HTTP_STATUS } from '../../constants/httpStatus.js';
import { MESSAGES } from '../../constants/messages.js';
import { ApiError } from '../../utils/apiError.js';
import { getPaginationParams, buildPaginationMeta } from '../../utils/pagination.js';

const ALLOWED_TYPES = ['INCOME', 'EXPENSE'];
const DATE_ONLY_REGEX = /^\d{4}-\d{2}-\d{2}$/;

function parseValidDate(value, fieldName) {
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) {
    throw new ApiError(HTTP_STATUS.UNPROCESSABLE_ENTITY, MESSAGES.INVALID_INPUT, {
      [fieldName]: `${fieldName} must be a valid date.`,
    });
  }
  return parsed;
}

function parseDateOnlyFilter(value, fieldName, endOfDay = false) {
  if (!DATE_ONLY_REGEX.test(value)) {
    throw new ApiError(HTTP_STATUS.UNPROCESSABLE_ENTITY, MESSAGES.INVALID_INPUT, {
      [fieldName]: `${fieldName} must be in YYYY-MM-DD format.`,
    });
  }
  const suffix = endOfDay ? 'T23:59:59.999+07:00' : 'T00:00:00+07:00';
  return parseValidDate(`${value}${suffix}`, fieldName);
}

/**
 * Validasi kepemilikan wallet dan category di dalam workspace aktif,
 * serta memastikan tipe transaksi cocok dengan tipe kategori.
 */
async function validateOwnershipAndType(workspaceId, walletId, categoryId, transactionType) {
  const [wallet, category] = await Promise.all([
    prisma.wallet.findFirst({
      where: { id: walletId, workspace_id: workspaceId },
    }),
    prisma.category.findFirst({
      where: { id: categoryId, workspace_id: workspaceId },
    }),
  ]);

  if (!wallet) {
    throw new ApiError(HTTP_STATUS.NOT_FOUND, MESSAGES.NOT_FOUND, {
      wallet_id: 'Wallet not found in this workspace.',
    });
  }

  if (!category) {
    throw new ApiError(HTTP_STATUS.NOT_FOUND, MESSAGES.NOT_FOUND, {
      category_id: 'Category not found in this workspace.',
    });
  }

  if (category.type !== transactionType) {
    throw new ApiError(HTTP_STATUS.UNPROCESSABLE_ENTITY, MESSAGES.INVALID_INPUT, {
      category_id: `Category "${category.name}" is for ${category.type}, cannot be used for ${transactionType}.`,
    });
  }

  return { wallet, category };
}

export const createTransaction = async (
  workspaceId,
  userId,
  { wallet_id, category_id, type, amount, description, transaction_date }
) => {
  const normalizedType = type.toUpperCase().trim();
  const numericAmount = Number(amount);

  if (!ALLOWED_TYPES.includes(normalizedType)) {
    throw new ApiError(HTTP_STATUS.UNPROCESSABLE_ENTITY, MESSAGES.INVALID_INPUT, {
      type: `Transaction type must be one of: ${ALLOWED_TYPES.join(', ')}.`,
    });
  }

  if (Number.isNaN(numericAmount) || numericAmount <= 0) {
    throw new ApiError(HTTP_STATUS.UNPROCESSABLE_ENTITY, MESSAGES.INVALID_INPUT, {
      amount: 'Amount must be greater than 0.',
    });
  }

  const { wallet } = await validateOwnershipAndType(
    workspaceId,
    wallet_id,
    category_id,
    normalizedType
  );

  // Cek kecukupan saldo jika transaksi adalah EXPENSE
  if (normalizedType === 'EXPENSE' && Number(wallet.balance) < numericAmount) {
    throw new ApiError(HTTP_STATUS.UNPROCESSABLE_ENTITY, MESSAGES.INVALID_INPUT, {
      amount: `Insufficient balance in wallet "${wallet.name}".`,
    });
  }

  const parsedTransactionDate = transaction_date
    ? parseValidDate(transaction_date, 'transaction_date')
    : new Date();

  const balanceDelta = normalizedType === 'INCOME' ? numericAmount : -numericAmount;

  return prisma.$transaction(async (tx) => {
    const created = await tx.transaction.create({
      data: {
        workspace_id: workspaceId,
        wallet_id,
        category_id,
        type: normalizedType,
        amount: numericAmount,
        description: description ? description.trim() : null,
        transaction_date: parsedTransactionDate,
        created_by: userId,
      },
      include: {
        wallet: { select: { id: true, name: true, type: true } },
        category: { select: { id: true, name: true, type: true } },
      },
    });

    await tx.wallet.update({
      where: { id: wallet_id },
      data: {
        balance: { increment: balanceDelta },
        updated_at: new Date(),
        updated_by: userId,
      },
    });

    return created;
  });
};

export const getWorkspaceTransactions = async (workspaceId, query = {}) => {
  const { page, limit, skip } = getPaginationParams(query);
  const where = { workspace_id: workspaceId };

  if (query.type) {
    const normalizedType = query.type.toUpperCase().trim();
    if (!ALLOWED_TYPES.includes(normalizedType)) {
      throw new ApiError(HTTP_STATUS.UNPROCESSABLE_ENTITY, MESSAGES.INVALID_INPUT, {
        type: `Transaction type must be one of: ${ALLOWED_TYPES.join(', ')}.`,
      });
    }
    where.type = normalizedType;
  }

  if (query.wallet_id) where.wallet_id = query.wallet_id;
  if (query.category_id) where.category_id = query.category_id;

  if (query.search) {
    where.description = { contains: query.search.trim(), mode: 'insensitive' };
  }

  // Filter rentang tanggal (YYYY-MM-DD)
  if (query.start_date || query.end_date) {
    where.transaction_date = {};
    if (query.start_date) {
      where.transaction_date.gte = parseDateOnlyFilter(query.start_date, 'start_date', false);
    }
    if (query.end_date) {
      where.transaction_date.lte = parseDateOnlyFilter(query.end_date, 'end_date', true);
    }
  }

  const [transactions, totalItems, incomeAgg, expenseAgg] = await prisma.$transaction([
    prisma.transaction.findMany({
      where,
      include: {
        wallet: { select: { id: true, name: true, type: true } },
        category: { select: { id: true, name: true, type: true } },
      },
      orderBy: [{ transaction_date: 'desc' }, { created_at: 'desc' }],
      skip,
      take: limit,
    }),
    prisma.transaction.count({ where }),
    prisma.transaction.aggregate({
      where: { ...where, type: 'INCOME' },
      _sum: { amount: true },
    }),
    prisma.transaction.aggregate({
      where: { ...where, type: 'EXPENSE' },
      _sum: { amount: true },
    }),
  ]);

  const totalIncome = Number(incomeAgg._sum.amount || 0);
  const totalExpense = Number(expenseAgg._sum.amount || 0);

  return {
    summary: {
      total_income: totalIncome,
      total_expense: totalExpense,
      net_cashflow: totalIncome - totalExpense,
    },
    transactions,
    pagination: buildPaginationMeta({ totalItems, page, limit }),
  };
};

export const getTransactionById = async (workspaceId, transactionId) => {
  const transaction = await prisma.transaction.findFirst({
    where: {
      id: transactionId,
      workspace_id: workspaceId,
    },
    include: {
      wallet: { select: { id: true, name: true, type: true } },
      category: { select: { id: true, name: true, type: true } },
    },
  });

  if (!transaction) {
    throw new ApiError(HTTP_STATUS.NOT_FOUND, MESSAGES.NOT_FOUND);
  }

  return transaction;
};

export const updateTransaction = async (
  workspaceId,
  userId,
  transactionId,
  { wallet_id, category_id, type, amount, description, transaction_date }
) => {
  const existing = await getTransactionById(workspaceId, transactionId);

  const nextWalletId = wallet_id ?? existing.wallet_id;
  const nextCategoryId = category_id ?? existing.category_id;
  const nextType = type ? type.toUpperCase().trim() : existing.type;
  const nextAmount = amount !== undefined ? Number(amount) : Number(existing.amount);

  if (!ALLOWED_TYPES.includes(nextType)) {
    throw new ApiError(HTTP_STATUS.UNPROCESSABLE_ENTITY, MESSAGES.INVALID_INPUT, {
      type: `Transaction type must be one of: ${ALLOWED_TYPES.join(', ')}.`,
    });
  }

  if (Number.isNaN(nextAmount) || nextAmount <= 0) {
    throw new ApiError(HTTP_STATUS.UNPROCESSABLE_ENTITY, MESSAGES.INVALID_INPUT, {
      amount: 'Amount must be greater than 0.',
    });
  }

  const parsedNextDate =
    transaction_date !== undefined
      ? parseValidDate(transaction_date, 'transaction_date')
      : undefined;

  const { wallet: targetWallet } = await validateOwnershipAndType(
    workspaceId,
    nextWalletId,
    nextCategoryId,
    nextType
  );

  // Hitung selisih saldo untuk dompet lama & dompet baru
  const oldEffect = existing.type === 'INCOME' ? Number(existing.amount) : -Number(existing.amount);
  const newEffect = nextType === 'INCOME' ? nextAmount : -nextAmount;

  if (existing.wallet_id === nextWalletId) {
    const projectedBalance = Number(targetWallet.balance) + (newEffect - oldEffect);
    if (newEffect < oldEffect && projectedBalance < 0) {
      throw new ApiError(HTTP_STATUS.UNPROCESSABLE_ENTITY, MESSAGES.INVALID_INPUT, {
        amount: `Insufficient balance in wallet "${targetWallet.name}".`,
      });
    }
  } else if (newEffect < 0 && Number(targetWallet.balance) + newEffect < 0) {
    throw new ApiError(HTTP_STATUS.UNPROCESSABLE_ENTITY, MESSAGES.INVALID_INPUT, {
      amount: `Insufficient balance in wallet "${targetWallet.name}".`,
    });
  }

  return prisma.$transaction(async (tx) => {
    if (existing.wallet_id === nextWalletId) {
      const netDelta = newEffect - oldEffect;
      if (netDelta !== 0) {
        await tx.wallet.update({
          where: { id: nextWalletId },
          data: {
            balance: { increment: netDelta },
            updated_at: new Date(),
            updated_by: userId,
          },
        });
      }
    } else {
      // Kembalikan saldo pada dompet lama, lalu terapkan transaksi pada dompet baru
      await tx.wallet.update({
        where: { id: existing.wallet_id },
        data: {
          balance: { decrement: oldEffect },
          updated_at: new Date(),
          updated_by: userId,
        },
      });

      await tx.wallet.update({
        where: { id: nextWalletId },
        data: {
          balance: { increment: newEffect },
          updated_at: new Date(),
          updated_by: userId,
        },
      });
    }

    const dataToUpdate = {
      wallet_id: nextWalletId,
      category_id: nextCategoryId,
      type: nextType,
      amount: nextAmount,
      updated_at: new Date(),
      updated_by: userId,
    };

    if (description !== undefined) {
      dataToUpdate.description = description ? description.trim() : null;
    }
    if (parsedNextDate !== undefined) {
      dataToUpdate.transaction_date = parsedNextDate;
    }

    return tx.transaction.update({
      where: { id: transactionId },
      data: dataToUpdate,
      include: {
        wallet: { select: { id: true, name: true, type: true } },
        category: { select: { id: true, name: true, type: true } },
      },
    });
  });
};

export const deleteTransaction = async (workspaceId, userId, transactionId) => {
  const existing = await getTransactionById(workspaceId, transactionId);

  // Kebalikan efek transaksi untuk mengembalikan saldo wallet
  const revertDelta =
    existing.type === 'INCOME' ? -Number(existing.amount) : Number(existing.amount);

  await prisma.$transaction(async (tx) => {
    await tx.wallet.update({
      where: { id: existing.wallet_id },
      data: {
        balance: { increment: revertDelta },
        updated_at: new Date(),
        updated_by: userId,
      },
    });

    await tx.transaction.delete({
      where: { id: transactionId },
    });
  });
};