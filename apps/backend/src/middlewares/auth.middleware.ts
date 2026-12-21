import type { NextFunction, Request, Response } from 'express';
import type { AuthUser, UserRole } from '@mock-exam/shared-types';
import { Permission, Role, User } from '../database/sequelize.js';
import { verifyAccessToken } from '../utils/jwt.js';

declare global {
  namespace Express {
    interface Request {
      user?: AuthUser;
    }
  }
}

export function mapUserToAuthUser(user: User): AuthUser {
  const roleName = (user.role?.name ?? 'USER') as UserRole;
  const permissions = (user.role?.permissions ?? []).map((p) => p.name);

  return {
    id: user.id,
    firstName: user.firstName,
    lastName: user.lastName,
    email: user.email,
    role: roleName,
    permissions,
    preferredLanguage: user.preferredLanguage,
    isActive: user.isActive,
    isEmailVerified: user.isEmailVerified,
  };
}

export async function authenticate(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  const authHeader = req.headers.authorization;
  if (!authHeader?.startsWith('Bearer ')) {
    res.status(401).json({
      status: 'error',
      message: 'Authentication required',
      timestamp: new Date().toISOString(),
    });
    return;
  }

  const token = authHeader.slice('Bearer '.length).trim();

  try {
    const payload = verifyAccessToken(token);
    const user = await User.findByPk(payload.sub, {
      include: [
        {
          model: Role,
          as: 'role',
          include: [
            {
              model: Permission,
              as: 'permissions',
              attributes: ['name'],
              through: { attributes: [] },
            },
          ],
        },
      ],
    });

    if (!user || !user.isActive) {
      res.status(401).json({
        status: 'error',
        message: 'Invalid or inactive account',
        timestamp: new Date().toISOString(),
      });
      return;
    }

    req.user = mapUserToAuthUser(user);
    next();
  } catch {
    res.status(401).json({
      status: 'error',
      message: 'Invalid or expired access token',
      timestamp: new Date().toISOString(),
    });
  }
}

export function requireRole(...allowedRoles: UserRole[]) {
  return (req: Request, res: Response, next: NextFunction): void => {
    if (!req.user) {
      res.status(401).json({
        status: 'error',
        message: 'Authentication required',
        timestamp: new Date().toISOString(),
      });
      return;
    }

    if (req.user.role !== 'ROOT' && !allowedRoles.includes(req.user.role)) {
      res.status(403).json({
        status: 'error',
        message: 'Forbidden: insufficient role permissions',
        timestamp: new Date().toISOString(),
      });
      return;
    }

    next();
  };
}

export function requirePermission(...requiredPermissions: string[]) {
  return (req: Request, res: Response, next: NextFunction): void => {
    if (!req.user) {
      res.status(401).json({
        status: 'error',
        message: 'Authentication required',
        timestamp: new Date().toISOString(),
      });
      return;
    }

    if (req.user.role === 'ROOT') {
      next();
      return;
    }

    const userPermissions = new Set(req.user.permissions);
    const hasAll = requiredPermissions.every((perm) => userPermissions.has(perm));

    if (!hasAll) {
      res.status(403).json({
        status: 'error',
        message: 'Forbidden: missing required permission',
        timestamp: new Date().toISOString(),
      });
      return;
    }

    next();
  };
}

export function requireAnyPermission(...requiredPermissions: string[]) {
  return (req: Request, res: Response, next: NextFunction): void => {
    if (!req.user) {
      res.status(401).json({
        status: 'error',
        message: 'Authentication required',
        timestamp: new Date().toISOString(),
      });
      return;
    }

    if (req.user.role === 'ROOT') {
      next();
      return;
    }

    const userPermissions = new Set(req.user.permissions);
    const hasAny = requiredPermissions.some((perm) => userPermissions.has(perm));

    if (!hasAny) {
      res.status(403).json({
        status: 'error',
        message: 'Forbidden: missing required permission',
        timestamp: new Date().toISOString(),
      });
      return;
    }

    next();
  };
}
