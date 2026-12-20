import { Op } from 'sequelize';
import type { PermissionDto, RoleWithPermissionsDto } from '@mock-exam/shared-types';
import { Permission, Role, RolePermission, sequelize } from '../../database/sequelize.js';
import { HttpError } from '../../utils/httpError.js';

function mapPermission(permission: Permission): PermissionDto {
  return {
    id: permission.id,
    name: permission.name,
    module: permission.module,
    description: permission.description,
  };
}

export class RolesService {
  public async listRoles(): Promise<RoleWithPermissionsDto[]> {
    const roles = await Role.findAll({
      where: {
        name: {
          [Op.ne]: 'ROOT',
        },
      },
      order: [['name', 'ASC']],
      include: [
        {
          model: Permission,
          as: 'permissions',
          through: { attributes: [] },
        },
      ],
    });

    return roles.map((role) => {
      const permissions = (role.permissions ?? []).map(mapPermission);
      return {
        id: role.id,
        name: role.name,
        description: role.description,
        isSystem: role.isSystem,
        permissionIds: permissions.map((p) => p.id),
        permissions,
      };
    });
  }

  public async listPermissions(): Promise<PermissionDto[]> {
    const permissions = await Permission.findAll({
      order: [
        ['module', 'ASC'],
        ['name', 'ASC'],
      ],
    });

    return permissions.map(mapPermission);
  }

  public async updateRolePermissions(
    roleId: string,
    permissionIds: string[],
    grantedByUserId: string
  ): Promise<RoleWithPermissionsDto> {
    if (!sequelize) {
      throw new HttpError(500, 'Database connection is not configured');
    }

    const role = await Role.findByPk(roleId);
    if (!role) {
      throw new HttpError(404, 'Role not found');
    }
    if (role.name === 'ROOT') {
      throw new HttpError(403, 'ROOT role permissions cannot be modified');
    }

    const uniqueIds = Array.from(new Set(permissionIds));

    if (uniqueIds.length > 0) {
      const foundPermissions = await Permission.findAll({
        where: { id: uniqueIds },
        attributes: ['id'],
      });
      if (foundPermissions.length !== uniqueIds.length) {
        throw new HttpError(400, 'One or more permission IDs are invalid');
      }
    }

    await sequelize.transaction(async (transaction) => {
      const existingRows = await RolePermission.findAll({
        where: { roleId },
        transaction,
      });

      const existingIds = new Set(existingRows.map((row) => row.permissionId));
      const targetIds = new Set(uniqueIds);

      const toRemove = existingRows
        .filter((row) => !targetIds.has(row.permissionId))
        .map((row) => row.permissionId);

      const toAdd = uniqueIds.filter((id) => !existingIds.has(id));

      if (toRemove.length > 0) {
        await RolePermission.destroy({
          where: {
            roleId,
            permissionId: toRemove,
          },
          transaction,
        });
      }

      if (toAdd.length > 0) {
        await RolePermission.bulkCreate(
          toAdd.map((permissionId) => ({
            roleId,
            permissionId,
            createdBy: grantedByUserId,
          })),
          { transaction }
        );
      }
    });

    const updated = await Role.findByPk(roleId, {
      include: [
        {
          model: Permission,
          as: 'permissions',
          through: { attributes: [] },
        },
      ],
    });

    if (!updated) {
      throw new HttpError(404, 'Role not found');
    }

    const permissions = (updated.permissions ?? []).map(mapPermission);
    return {
      id: updated.id,
      name: updated.name,
      description: updated.description,
      isSystem: updated.isSystem,
      permissionIds: permissions.map((p) => p.id),
      permissions,
    };
  }
}

export const rolesService = new RolesService();
