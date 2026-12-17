import prisma from '../../config/database.js';
import { HTTP_STATUS } from '../../constants/httpStatus.js';
import { MESSAGES } from '../../constants/messages.js';
import { ApiError } from '../../utils/apiError.js';
import { getPaginationParams, buildPaginationMeta } from '../../utils/pagination.js';

const ALLOWED_ROLES = ['OWNER', 'EDITOR', 'VIEWER'];

export const getUserWorkspaces = async (userId, query = {}) => {
  const { page, limit, skip } = getPaginationParams(query);
  const where = { user_id: userId };

  if (query.search) {
    where.workspace = {
      name: { contains: query.search.trim(), mode: 'insensitive' },
    };
  }

  if (query.role) {
    const normalizedRole = String(query.role).toUpperCase().trim();
    if (!ALLOWED_ROLES.includes(normalizedRole)) {
      throw new ApiError(HTTP_STATUS.UNPROCESSABLE_ENTITY, MESSAGES.INVALID_INPUT, {
        role: `Role must be one of: ${ALLOWED_ROLES.join(', ')}.`,
      });
    }
    where.role = normalizedRole;
  }

  const [memberships, totalItems] = await prisma.$transaction([
    prisma.workspaceMember.findMany({
      where,
      include: {
        workspace: {
          include: {
            _count: { select: { members: true } },
          },
        },
      },
      orderBy: { created_at: 'asc' },
      skip,
      take: limit,
    }),
    prisma.workspaceMember.count({ where }),
  ]);

  const workspaces = memberships.map((m) => ({
    id: m.workspace.id,
    name: m.workspace.name,
    description: m.workspace.description,
    role: m.role,
    member_count: m.workspace._count.members,
    created_at: m.workspace.created_at,
  }));

  return {
    workspaces,
    pagination: buildPaginationMeta({ totalItems, page, limit }),
  };
};

export const createWorkspace = async (userId, payload) => {
  const { name, description } = payload;

  if (!name?.trim()) {
    throw new ApiError(HTTP_STATUS.BAD_REQUEST, 'Workspace name is required.');
  }

  return prisma.workspace.create({
    data: {
      name: name.trim(),
      description: description?.trim() || null,
      created_by: userId,
      members: {
        create: {
          user_id: userId,
          role: 'OWNER',
          created_by: userId,
        },
      },
    },
  });
};

export const getWorkspaceMembers = async (workspaceId, requesterId) => {
  const isMember = await prisma.workspaceMember.findUnique({
    where: {
      workspace_id_user_id: {
        workspace_id: workspaceId,
        user_id: requesterId,
      },
    },
  });

  if (!isMember) {
    throw new ApiError(
      HTTP_STATUS.FORBIDDEN,
      'Access denied. You are not a member of this workspace.'
    );
  }

  return prisma.workspaceMember.findMany({
    where: { workspace_id: workspaceId },
    include: {
      user: { select: { id: true, name: true, email: true } },
    },
    orderBy: { created_at: 'asc' },
  });
};

export const inviteOrUpdateMember = async (workspaceId, requesterId, payload) => {
  const { email, role = 'EDITOR' } = payload;

  if (!email?.trim()) {
    throw new ApiError(HTTP_STATUS.BAD_REQUEST, 'Member email is required.');
  }

  const requester = await prisma.workspaceMember.findUnique({
    where: {
      workspace_id_user_id: {
        workspace_id: workspaceId,
        user_id: requesterId,
      },
    },
  });

  if (!requester || requester.role !== 'OWNER') {
    throw new ApiError(
      HTTP_STATUS.FORBIDDEN,
      'Only workspace OWNER can invite or update members.'
    );
  }

  const targetUser = await prisma.user.findUnique({
    where: { email: String(email).toLowerCase().trim() },
  });

  if (!targetUser) {
    throw new ApiError(
      HTTP_STATUS.NOT_FOUND,
      MESSAGES.NOT_FOUND || 'User with this email is not registered.'
    );
  }

  const assignedRole = String(role).toUpperCase().trim();

  if (!ALLOWED_ROLES.includes(assignedRole)) {
    throw new ApiError(HTTP_STATUS.UNPROCESSABLE_ENTITY, MESSAGES.INVALID_INPUT, {
      role: `Role must be one of: ${ALLOWED_ROLES.join(', ')}.`,
    });
  }

  return prisma.workspaceMember.upsert({
    where: {
      workspace_id_user_id: {
        workspace_id: workspaceId,
        user_id: targetUser.id,
      },
    },
    update: {
      role: assignedRole,
      updated_by: requesterId,
      updated_at: new Date(),
    },
    create: {
      workspace_id: workspaceId,
      user_id: targetUser.id,
      role: assignedRole,
      created_by: requesterId,
    },
    include: {
      user: { select: { id: true, name: true, email: true } },
    },
  });
};

export const removeMember = async (workspaceId, requesterId, targetUserId) => {
  const requester = await prisma.workspaceMember.findUnique({
    where: {
      workspace_id_user_id: {
        workspace_id: workspaceId,
        user_id: requesterId,
      },
    },
  });

  if (!requester || requester.role !== 'OWNER') {
    throw new ApiError(
      HTTP_STATUS.FORBIDDEN,
      'Only workspace OWNER can remove workspace members.'
    );
  }

  if (targetUserId === requesterId) {
    throw new ApiError(HTTP_STATUS.BAD_REQUEST, 'Workspace OWNER cannot remove themselves.');
  }

  const targetMember = await prisma.workspaceMember.findUnique({
    where: {
      workspace_id_user_id: {
        workspace_id: workspaceId,
        user_id: targetUserId,
      },
    },
  });

  if (!targetMember) {
    throw new ApiError(
      HTTP_STATUS.NOT_FOUND,
      MESSAGES.NOT_FOUND || 'Member not found in this workspace.'
    );
  }

  await prisma.workspaceMember.delete({
    where: {
      workspace_id_user_id: {
        workspace_id: workspaceId,
        user_id: targetUserId,
      },
    },
  });
};