import prisma from '../../config/database.js';
import { HTTP_STATUS } from '../../constants/httpStatus.js';
import { MESSAGES } from '../../constants/messages.js';
import { ApiError } from '../../utils/apiError.js';
import { getPaginationParams, buildPaginationMeta } from '../../utils/pagination.js';

/**
 * Menghitung realisasi pengeluaran (spent) pada kategori, bulan, dan tahun tertentu
 * di dalam workspace aktif (mencakup seluruh transaksi kolaborator).
 */
async function calculateSpentAmount(workspaceId, categoryId, month, year) {
  const paddedMonth = String(month).padStart(2, '0');
  const lastDay = new Date(year, month, 0).getDate();

  const startDate = `${year}-${paddedMonth}-01T00:00:00+07:00`;
  const endDate = `${year}-${paddedMonth}-${String(lastDay).padStart(2, '0')}T23:59:59.999+07:00`;

  const result = await prisma.transaction.aggregate({
    where: {
      workspace_id: workspaceId,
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

export const createBudget = async (workspaceId, userId, { category_id, amount, month, year }) => {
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

  // Pastikan kategori milik workspace aktif dan bertipe EXPENSE
  const category = await prisma.category.findFirst({
    where: { id: category_id, workspace_id: workspaceId },
  });

  if (!category) {
    throw new ApiError(HTTP_STATUS.NOT_FOUND, MESSAGES.NOT_FOUND, {
      category_id: 'Category not found in this workspace.',
    });
  }

  if (category.type !== 'EXPENSE') {
    throw new ApiError(HTTP_STATUS.UNPROCESSABLE_ENTITY, MESSAGES.INVALID_INPUT, {
      category_id: 'Budget can only be set for EXPENSE categories.',
    });
  }

  // Cegah duplikasi budget pada kategori, bulan, dan tahun yang sama di workspace ini
  const existingBudget = await prisma.budget.findUnique({
    where: {
      workspace_id_category_id_month_year: {
        workspace_id: workspaceId,
        category_id,
        month: numericMonth,
        year: numericYear,
      },
    },
    select: { id: true },
  });

  if (existingBudget) {
    throw new ApiError(HTTP_STATUS.CONFLICT, MESSAGES.DUPLICATE_ENTRY, {
      category_id: `Budget for "${category.name}" in ${numericMonth}/${numericYear} already exists in this workspace.`,
    });
  }

  const created = await prisma.budget.create({
    data: {
      workspace_id: workspaceId,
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

  const spentAmount = await calculateSpentAmount(workspaceId, category_id, numericMonth, numericYear);
  return attachBudgetMetrics(created, spentAmount);
};

export const getWorkspaceBudgets = async (workspaceId, query = {}) => {
  const { page, limit, skip } = getPaginationParams(query);
  const where = { workspace_id: workspaceId };

  if (query.month !== undefined) {
    const numericMonth = Number(query.month);
    if (!Number.isInteger(numericMonth) || numericMonth < 1 || numericMonth > 12) {
      throw new ApiError(HTTP_STATUS.UNPROCESSABLE_ENTITY, MESSAGES.INVALID_INPUT, {
        month: 'Month must be between 1 and 12.',
      });
    }
    where.month = numericMonth;
  }
  if (query.year !== undefined) {
    const numericYear = Number(query.year);
    if (!Number.isInteger(numericYear) || numericYear < 2000 || numericYear > 2100) {
      throw new ApiError(HTTP_STATUS.UNPROCESSABLE_ENTITY, MESSAGES.INVALID_INPUT, {
        year: 'Year must be a valid 4-digit year.',
      });
    }
    where.year = numericYear;
  }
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
        workspaceId,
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

export const getBudgetById = async (workspaceId, budgetId) => {
  const budget = await prisma.budget.findFirst({
    where: {
      id: budgetId,
      workspace_id: workspaceId,
    },
    include: {
      category: { select: { id: true, name: true, type: true } },
    },
  });

  if (!budget) {
    throw new ApiError(HTTP_STATUS.NOT_FOUND, MESSAGES.NOT_FOUND);
  }

  const spentAmount = await calculateSpentAmount(
    workspaceId,
    budget.category_id,
    budget.month,
    budget.year
  );

  return attachBudgetMetrics(budget, spentAmount);
};

export const updateBudget = async (workspaceId, userId, budgetId, { amount }) => {
  const existing = await prisma.budget.findFirst({
    where: { id: budgetId, workspace_id: workspaceId },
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
      updated_at: new Date(),
      updated_by: userId,
    },
    include: {
      category: { select: { id: true, name: true, type: true } },
    },
  });

  const spentAmount = await calculateSpentAmount(
    workspaceId,
    updated.category_id,
    updated.month,
    updated.year
  );

  return attachBudgetMetrics(updated, spentAmount);
};

export const deleteBudget = async (workspaceId, budgetId) => {
  const existing = await prisma.budget.findFirst({
    where: { id: budgetId, workspace_id: workspaceId },
    select: { id: true },
  });

  if (!existing) {
    throw new ApiError(HTTP_STATUS.NOT_FOUND, MESSAGES.NOT_FOUND);
  }

  await prisma.budget.delete({
    where: { id: budgetId },
  });
};