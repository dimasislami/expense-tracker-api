import prisma from '../../config/database.js';
import { HTTP_STATUS } from '../../constants/httpStatus.js';
import { MESSAGES } from '../../constants/messages.js';
import { ApiError } from '../../utils/apiError.js';
import { formatJakartaISO } from '../../utils/date.js';
import { getPaginationParams, buildPaginationMeta } from '../../utils/pagination.js';

/**
 * Menghitung realisasi pengeluaran (spent) pada kategori, bulan, dan tahun tertentu
 */
async function calculateSpentAmount(userId, categoryId, month, year) {
  const paddedMonth = String(month).padStart(2, '0');
  const lastDay = new Date(year, month, 0).getDate();

  const startDate = `${year}-${paddedMonth}-01T00:00:00+07:00`;
  const endDate = `${year}-${paddedMonth}-${String(lastDay).padStart(2, '0')}T23:59:59+07:00`;

  const result = await prisma.transaction.aggregate({
    where: {
      user_id: userId,
      category_id: categoryId,
      type: 'EXPENSE',
      transaction_date: {
        gte: startDate,
        lte: endDate,
      },
    },
    _sum: { amount: true },
  });

  return Number(result._sum.amount || 0);
}

function attachBudgetMetrics(budget, spentAmount) {
  const limitAmount = Number(budget.amount);
  const remainingAmount = limitAmount - spentAmount;
  const usagePercentage = limitAmount > 0 ? Number(((spentAmount / limitAmount) * 100).toFixed(2)) : 0;

  return {
    ...budget,
    spent_amount: spentAmount,
    remaining_amount: remainingAmount,
    usage_percentage: usagePercentage,
    is_over_budget: spentAmount > limitAmount,
  };
}

export const createBudget = async (userId, { category_id, amount, month, year }) => {
  const numericAmount = Number(amount);
  const numericMonth = Number(month);
  const numericYear = Number(year);

  if (Number.isNaN(numericAmount) || numericAmount <= 0) {
    throw new ApiError(HTTP_STATUS.UNPROCESSABLE_ENTITY, MESSAGES.INVALID_INPUT, {
      amount: 'Budget amount must be greater than 0.',
    });
  }

  if (!Number.isInteger(numericMonth) || numericMonth < 1 || numericMonth > 12) {
    throw new ApiError(HTTP_STATUS.UNPROCESSABLE_ENTITY, MESSAGES.INVALID_INPUT, {
      month: 'Month must be between 1 and 12.',
    });
  }

  if (!Number.isInteger(numericYear) || numericYear < 2000 || numericYear > 2100) {
    throw new ApiError(HTTP_STATUS.UNPROCESSABLE_ENTITY, MESSAGES.INVALID_INPUT, {
      year: 'Year must be a valid 4-digit year.',
    });
  }

  // Pastikan kategori milik user dan bertipe EXPENSE
  const category = await prisma.category.findFirst({
    where: { id: category_id, user_id: userId },
  });

  if (!category) {
    throw new ApiError(HTTP_STATUS.NOT_FOUND, MESSAGES.NOT_FOUND, {
      category_id: 'Category not found.',
    });
  }

  if (category.type !== 'EXPENSE') {
    throw new ApiError(HTTP_STATUS.UNPROCESSABLE_ENTITY, MESSAGES.INVALID_INPUT, {
      category_id: 'Budget can only be set for EXPENSE categories.',
    });
  }

  // Cegah duplikasi budget pada kategori, bulan, dan tahun yang sama
  const existingBudget = await prisma.budget.findFirst({
    where: {
      user_id: userId,
      category_id,
      month: numericMonth,
      year: numericYear,
    },
    select: { id: true },
  });

  if (existingBudget) {
    throw new ApiError(HTTP_STATUS.CONFLICT, MESSAGES.DUPLICATE_ENTRY, {
      category_id: `Budget for "${category.name}" in ${numericMonth}/${numericYear} already exists.`,
    });
  }

  const created = await prisma.budget.create({
    data: {
      user_id: userId,
      category_id,
      amount: numericAmount,
      month: numericMonth,
      year: numericYear,
      created_by: userId,
    },
    include: {
      category: { select: { id: true, name: true, type: true } },
    },
  });

  const spentAmount = await calculateSpentAmount(userId, category_id, numericMonth, numericYear);
  return attachBudgetMetrics(created, spentAmount);
};

export const getUserBudgets = async (userId, query = {}) => {
  const { page, limit, skip } = getPaginationParams(query);
  const where = { user_id: userId };

  if (query.month) where.month = Number(query.month);
  if (query.year) where.year = Number(query.year);
  if (query.category_id) where.category_id = query.category_id;

  const [budgets, totalItems] = await prisma.$transaction([
    prisma.budget.findMany({
      where,
      include: {
        category: { select: { id: true, name: true, type: true } },
      },
      orderBy: [{ year: 'desc' }, { month: 'desc' }, { created_at: 'desc' }],
      skip,
      take: limit,
    }),
    prisma.budget.count({ where }),
  ]);

  const enrichedBudgets = await Promise.all(
    budgets.map(async (budget) => {
      const spentAmount = await calculateSpentAmount(
        userId,
        budget.category_id,
        budget.month,
        budget.year
      );
      return attachBudgetMetrics(budget, spentAmount);
    })
  );

  return {
    budgets: enrichedBudgets,
    pagination: buildPaginationMeta({ totalItems, page, limit }),
  };
};

export const getBudgetById = async (userId, budgetId) => {
  const budget = await prisma.budget.findFirst({
    where: {
      id: budgetId,
      user_id: userId,
    },
    include: {
      category: { select: { id: true, name: true, type: true } },
    },
  });

  if (!budget) {
    throw new ApiError(HTTP_STATUS.NOT_FOUND, MESSAGES.NOT_FOUND);
  }

  const spentAmount = await calculateSpentAmount(
    userId,
    budget.category_id,
    budget.month,
    budget.year
  );

  return attachBudgetMetrics(budget, spentAmount);
};

export const updateBudget = async (userId, budgetId, { amount }) => {
  const existing = await prisma.budget.findFirst({
    where: { id: budgetId, user_id: userId },
  });

  if (!existing) {
    throw new ApiError(HTTP_STATUS.NOT_FOUND, MESSAGES.NOT_FOUND);
  }

  const numericAmount = Number(amount);
  if (Number.isNaN(numericAmount) || numericAmount <= 0) {
    throw new ApiError(HTTP_STATUS.UNPROCESSABLE_ENTITY, MESSAGES.INVALID_INPUT, {
      amount: 'Budget amount must be greater than 0.',
    });
  }

  const updated = await prisma.budget.update({
    where: { id: budgetId },
    data: {
      amount: numericAmount,
      updated_at: formatJakartaISO(),
      updated_by: userId,
    },
    include: {
      category: { select: { id: true, name: true, type: true } },
    },
  });

  const spentAmount = await calculateSpentAmount(
    userId,
    updated.category_id,
    updated.month,
    updated.year
  );

  return attachBudgetMetrics(updated, spentAmount);
};

export const deleteBudget = async (userId, budgetId) => {
  const existing = await prisma.budget.findFirst({
    where: { id: budgetId, user_id: userId },
    select: { id: true },
  });

  if (!existing) {
    throw new ApiError(HTTP_STATUS.NOT_FOUND, MESSAGES.NOT_FOUND);
  }

  await prisma.budget.delete({
    where: { id: budgetId },
  });
};