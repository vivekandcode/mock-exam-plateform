import {
  DataTypes,
  Model,
  type CreationOptional,
  type ForeignKey,
  type InferAttributes,
  type InferCreationAttributes,
  type Sequelize,
} from 'sequelize';
import type { Role } from './role.model.js';
import type { Permission } from './permission.model.js';
import type { User } from './user.model.js';

export class RolePermission extends Model<
  InferAttributes<RolePermission>,
  InferCreationAttributes<RolePermission>
> {
  declare roleId: ForeignKey<Role['id']>;
  declare permissionId: ForeignKey<Permission['id']>;
  declare createdBy: CreationOptional<ForeignKey<User['id']> | null>;
  declare createdAt: CreationOptional<Date>;
}

export function initRolePermissionModel(sequelize: Sequelize): typeof RolePermission {
  RolePermission.init(
    {
      roleId: {
        type: DataTypes.UUID,
        allowNull: false,
        primaryKey: true,
        field: 'role_id',
        references: {
          model: 'roles',
          key: 'id',
        },
        onDelete: 'CASCADE',
      },
      permissionId: {
        type: DataTypes.UUID,
        allowNull: false,
        primaryKey: true,
        field: 'permission_id',
        references: {
          model: 'permissions',
          key: 'id',
        },
        onDelete: 'CASCADE',
      },
      createdBy: {
        type: DataTypes.UUID,
        allowNull: true,
        defaultValue: null,
        field: 'created_by',
        references: {
          model: 'users',
          key: 'id',
        },
        onDelete: 'SET NULL',
      },
      createdAt: {
        type: DataTypes.DATE,
        allowNull: false,
        field: 'created_at',
      },
    },
    {
      sequelize,
      tableName: 'role_permissions',
      underscored: true,
      timestamps: true,
      updatedAt: false,
      indexes: [
        {
          name: 'idx_role_permissions_permission_id',
          fields: ['permission_id'],
        },
      ],
    }
  );

  return RolePermission;
}
