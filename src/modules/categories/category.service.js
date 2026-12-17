import prisma from '../../config/database.js';
import { HTTP_STATUS } from '../../constants/httpStatus.js';
import { MESSAGES } from '../../constants/messages.js';
import { ApiError } from '../../utils/apiError.js';
import { getPaginationParams, buildPaginationMeta } from '../../utils/pagination.js';

const ALLOWED_TYPES = ['INCOME', 'EXPENSE'];

export const createCategory = async (workspaceId, userId, { name, type, icon, color }) => {
  const normalizedName = name.trim();
  const normalizedType = type.toUpperCase().trim();

  if (!ALLOWED_TYPES.includes(normalizedType)) {
    throw new ApiError(HTTP_STATUS.UNPROCESSABLE_ENTITY, MESSAGES.INVALID_INPUT, {
      type: `Category type must be one of: ${ALLOWED_TYPES.join(', ')}.`,
    });
  }

  // Cegah duplikasi nama kategori dengan tipe yang sama di dalam workspace yang sama
  const existingCategory = await prisma.category.findFirst({
    where: {
      workspace_id: workspaceId,
      type: normalizedType,
      name: { equals: normalizedName, mode: 'insensitive' },
    },
    select: { id: true },
  });

  if (existingCategory) {
    throw new ApiError(HTTP_STATUS.CONFLICT, MESSAGES.DUPLICATE_ENTRY, {
      name: `Category "${normalizedName}" for ${normalizedType} already exists in this workspace.`,
    });
  }

  const dataToCreate = {
    workspace_id: workspaceId,
    name: normalizedName,
    type: normalizedType,
    created_by: userId,
  };

  if (icon !== undefined) dataToCreate.icon = icon;
  if (color !== undefined) dataToCreate.color = color;

  return prisma.category.create({
    data: dataToCreate,
  });
};

export const getWorkspaceCategories = async (workspaceId, query = {}) => {
  const { page, limit, skip } = getPaginationParams(query);
  const where = { workspace_id: workspaceId };

  // Filter berdasarkan tipe (INCOME / EXPENSE)
  if (query.type) {
    const normalizedType = query.type.toUpperCase().trim();
    if (!ALLOWED_TYPES.includes(normalizedType)) {
      throw new ApiError(HTTP_STATUS.UNPROCESSABLE_ENTITY, MESSAGES.INVALID_INPUT, {
        type: `Category type must be one of: ${ALLOWED_TYPES.join(', ')}.`,
      });
    }
    where.type = normalizedType;
  }

  // Filter pencarian nama kategori
  if (query.search) {
    where.name = { contains: query.search.trim(), mode: 'insensitive' };
  }

  const [categories, totalItems] = await prisma.$transaction([
    prisma.category.findMany({
      where,
      orderBy: [{ type: 'asc' }, { name: 'asc' }],
      skip,
      take: limit,
    }),
    prisma.category.count({ where }),
  ]);

  return {
    categories,
    pagination: buildPaginationMeta({ totalItems, page, limit }),
  };
};

export const getCategoryById = async (workspaceId, categoryId) => {
  const category = await prisma.category.findFirst({
    where: {
      id: categoryId,
      workspace_id: workspaceId,
    },
  });

  if (!category) {
    throw new ApiError(HTTP_STATUS.NOT_FOUND, MESSAGES.NOT_FOUND);
  }

  return category;
};

export const updateCategory = async (workspaceId, userId, categoryId, { name, type, icon, color }) => {
  const currentCategory = await getCategoryById(workspaceId, categoryId);

  if (name !== undefined && !String(name).trim()) {
    throw new ApiError(HTTP_STATUS.UNPROCESSABLE_ENTITY, MESSAGES.INVALID_INPUT, {
      name: 'Category name cannot be empty.',
    });
  }

  const nextName = name !== undefined ? name.trim() : currentCategory.name;
  const nextType = type !== undefined ? type.toUpperCase().trim() : currentCategory.type;

  if (!ALLOWED_TYPES.includes(nextType)) {
    throw new ApiError(HTTP_STATUS.UNPROCESSABLE_ENTITY, MESSAGES.INVALID_INPUT, {
      type: `Category type must be one of: ${ALLOWED_TYPES.join(', ')}.`,
    });
  }

  // Cek duplikasi di workspace yang sama jika name atau type berubah
  if (name !== undefined || type !== undefined) {
    const duplicate = await prisma.category.findFirst({
      where: {
        workspace_id: workspaceId,
        type: nextType,
        name: { equals: nextName, mode: 'insensitive' },
        NOT: { id: categoryId },
      },
      select: { id: true },
    });

    if (duplicate) {
      throw new ApiError(HTTP_STATUS.CONFLICT, MESSAGES.DUPLICATE_ENTRY, {
        name: `Category "${nextName}" for ${nextType} already exists in this workspace.`,
      });
    }
  }

  const dataToUpdate = {
    updated_at: new Date(),
    updated_by: userId,
  };

  if (name !== undefined) dataToUpdate.name = nextName;
  if (type !== undefined) dataToUpdate.type = nextType;
  if (icon !== undefined) dataToUpdate.icon = icon;
  if (color !== undefined) dataToUpdate.color = color;

  return prisma.category.update({
    where: { id: categoryId },
    data: dataToUpdate,
  });
};

export const deleteCategory = async (workspaceId, categoryId) => {
  await getCategoryById(workspaceId, categoryId);

  await prisma.category.delete({
    where: { id: categoryId },
  });
};