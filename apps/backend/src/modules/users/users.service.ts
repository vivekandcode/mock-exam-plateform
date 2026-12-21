import { Op, col, fn, where } from 'sequelize';
import type {
  AuthUser,
  PaginatedResponse,
  UserRole,
  UserSummaryDto,
} from '@mock-exam/shared-types';
import type { UpdateUserInput } from '@mock-exam/validations';
import { Role, User } from '../../database/sequelize.js';
import { HttpError } from '../../utils/httpError.js';

function mapUserSummary(user: User): UserSummaryDto {
  return {
    id: user.id,
    firstName: user.firstName,
    lastName: user.lastName,
    email: user.email,
    roleId: user.roleId,
    role: (user.role?.name ?? 'USER') as UserRole,
    preferredLanguage: user.preferredLanguage,
    isActive: user.isActive,
    isEmailVerified: user.isEmailVerified,
    lastLoginAt: user.lastLoginAt ? user.lastLoginAt.toISOString() : null,
    createdAt: user.createdAt?.toISOString(),
    updatedAt: user.updatedAt?.toISOString(),
  };
}

function normalizePagination(
  page?: number,
  limit?: number
): { page: number; limit: number; offset: number } {
  const safePage = Math.max(1, Math.floor(Number(page) || 1));
  const safeLimit = Math.min(100, Math.max(1, Math.floor(Number(limit) || 10)));
  return {
    page: safePage,
    limit: safeLimit,
    offset: (safePage - 1) * safeLimit,
  };
}

export class UsersService {
  public async listUsers(filters: {
    search?: string;
    roleId?: string;
    isActive?: string;
    page?: number;
    limit?: number;
  }): Promise<PaginatedResponse<UserSummaryDto>> {
    const { page, limit, offset } = normalizePagination(filters.page, filters.limit);

    const whereClause: Record<string | symbol, unknown> = {};

    if (filters.roleId) {
      whereClause.roleId = filters.roleId;
    }

    if (filters.isActive === 'true') {
      whereClause.isActive = true;
    } else if (filters.isActive === 'false') {
      whereClause.isActive = false;
    }

    if (filters.search?.trim()) {
      const q = `%${filters.search.trim()}%`;
      whereClause[Op.or] = [
        { firstName: { [Op.iLike]: q } },
        { lastName: { [Op.iLike]: q } },
        { email: { [Op.iLike]: q } },
      ];
    }

    const { count: total, rows: users } = await User.findAndCountAll({
      where: whereClause,
      attributes: { exclude: ['passwordHash'] },
      include: [
        {
          model: Role,
          as: 'role',
          attributes: ['id', 'name'],
        },
      ],
      order: [['created_at', 'DESC']],
      limit,
      offset,
    });

    const totalPages = Math.max(1, Math.ceil(total / limit));

    return {
      items: users.map(mapUserSummary),
      pagination: { page, limit, total, totalPages },
    };
  }

  public async getUserById(id: string): Promise<UserSummaryDto> {
    const user = await User.findByPk(id, {
      attributes: { exclude: ['passwordHash'] },
      include: [
        {
          model: Role,
          as: 'role',
          attributes: ['id', 'name'],
        },
      ],
    });

    if (!user) {
      throw new HttpError(404, 'User not found');
    }

    return mapUserSummary(user);
  }

  public async updateUser(
    id: string,
    input: UpdateUserInput,
    actor: AuthUser
  ): Promise<UserSummaryDto> {
    const user = await User.findByPk(id, {
      attributes: { exclude: ['passwordHash'] },
      include: [{ model: Role, as: 'role', attributes: ['id', 'name'] }],
    });

    if (!user) {
      throw new HttpError(404, 'User not found');
    }

    const targetRoleName = user.role?.name;
    if (targetRoleName === 'ROOT' && actor.role !== 'ROOT') {
      throw new HttpError(403, 'Forbidden: only ROOT can modify a ROOT user');
    }

    if (input.isActive === false && user.id === actor.id) {
      throw new HttpError(400, 'You cannot deactivate your own account');
    }

    if (input.email) {
      const normalizedEmail = input.email.trim().toLowerCase();
      if (normalizedEmail !== user.email.toLowerCase()) {
        const duplicate = await User.findOne({
          where: {
            [Op.and]: [where(fn('LOWER', col('email')), normalizedEmail), { id: { [Op.ne]: id } }],
          },
        });
        if (duplicate) {
          throw new HttpError(409, 'Another account with this email already exists');
        }
      }
    }

    if (input.roleId && input.roleId !== user.roleId) {
      const nextRole = await Role.findByPk(input.roleId);
      if (!nextRole) {
        throw new HttpError(404, 'Selected role not found');
      }
      if (nextRole.name === 'ROOT' && actor.role !== 'ROOT') {
        throw new HttpError(403, 'Forbidden: only ROOT can assign the ROOT role');
      }
      if (targetRoleName === 'ROOT' && nextRole.name !== 'ROOT') {
        throw new HttpError(400, 'The ROOT role cannot be removed from a ROOT user');
      }
    }

    await user.update({
      firstName: input.firstName !== undefined ? input.firstName.trim() : user.firstName,
      lastName: input.lastName !== undefined ? input.lastName.trim() : user.lastName,
      email: input.email !== undefined ? input.email.trim().toLowerCase() : user.email,
      roleId: input.roleId ?? user.roleId,
      preferredLanguage: input.preferredLanguage ?? user.preferredLanguage,
      isActive: input.isActive ?? user.isActive,
    });

    return this.getUserById(id);
  }

  public async deleteUser(id: string, actor: AuthUser): Promise<void> {
    if (id === actor.id) {
      throw new HttpError(400, 'You cannot delete your own account');
    }

    const user = await User.findByPk(id, {
      include: [{ model: Role, as: 'role', attributes: ['id', 'name'] }],
    });

    if (!user) {
      throw new HttpError(404, 'User not found');
    }

    if (user.role?.name === 'ROOT' && actor.role !== 'ROOT') {
      throw new HttpError(403, 'Forbidden: only ROOT can delete a ROOT user');
    }

    await user.destroy();
  }
}

export const usersService = new UsersService();

