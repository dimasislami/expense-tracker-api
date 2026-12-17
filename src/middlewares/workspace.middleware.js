import prisma from '../config/database.js';
import { HTTP_STATUS } from '../constants/httpStatus.js';
import { MESSAGES } from '../constants/messages.js';
import { ApiError } from '../utils/apiError.js';

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export const requireWorkspaceAccess = async (req, res, next) => {
  const userId = req.user.id;

  // 1. Wajib eksplisit di 1 tempat saja: header X-Workspace-Id (untuk semua HTTP method)
  const requestedWorkspaceId = req.headers['x-workspace-id'];

  if (!requestedWorkspaceId || !String(requestedWorkspaceId).trim()) {
    throw new ApiError(
      HTTP_STATUS.UNPROCESSABLE_ENTITY,
      MESSAGES.INVALID_INPUT,
      {
        'x-workspace-id': 'X-Workspace-Id header is required.',
      }
    );
  }

  const normalizedWorkspaceId = String(requestedWorkspaceId).trim();

  // 2. Validasi format UUID sebelum query ke Prisma agar tidak error Prisma P2023
  if (!UUID_REGEX.test(normalizedWorkspaceId)) {
    throw new ApiError(
      HTTP_STATUS.UNPROCESSABLE_ENTITY,
      MESSAGES.INVALID_INPUT,
      {
        'x-workspace-id': 'X-Workspace-Id header must be a valid UUID.',
      }
    );
  }

  // 3. Pastikan user benar-benar anggota workspace tersebut
  const membership = await prisma.workspaceMember.findUnique({
    where: {
      workspace_id_user_id: {
        workspace_id: normalizedWorkspaceId,
        user_id: userId,
      },
    },
  });

  if (!membership) {
    throw new ApiError(
      HTTP_STATUS.FORBIDDEN,
      'Access denied. You are not a member of this workspace.'
    );
  }

  // 4. Simpan context workspace aktif & role user ke request
  req.workspaceId = membership.workspace_id;
  req.workspaceRole = membership.role; // 'OWNER' | 'EDITOR' | 'VIEWER'
  next();
};

export const requireWritePermission = (req, res, next) => {
  if (req.workspaceRole === 'VIEWER') {
    throw new ApiError(
      HTTP_STATUS.FORBIDDEN,
      'Forbidden. VIEWER role has read-only access in this workspace.'
    );
  }
  next();
};