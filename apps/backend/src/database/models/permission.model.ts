import {
  DataTypes,
  Model,
  type CreationOptional,
  type InferAttributes,
  type InferCreationAttributes,
  type NonAttribute,
  type Sequelize,
} from 'sequelize';
import type { Role } from './role.model.js';

export class Permission extends Model<
  InferAttributes<Permission>,
  InferCreationAttributes<Permission>
> {
  declare id: CreationOptional<string>;
  declare name: string;
  declare module: string;
  declare description: CreationOptional<string | null>;
  declare createdAt: CreationOptional<Date>;

  // Associations
  declare roles?: NonAttribute<Role[]>;
}

export function initPermissionModel(sequelize: Sequelize): typeof Permission {
  Permission.init(
    {
      id: {
        type: DataTypes.UUID,
        defaultValue: DataTypes.UUIDV4,
        primaryKey: true,
      },
      name: {
        type: DataTypes.STRING(100),
        allowNull: false,
        unique: true,
      },
      module: {
        type: DataTypes.STRING(50),
        allowNull: false,
      },
      description: {
        type: DataTypes.STRING(255),
        allowNull: true,
        defaultValue: null,
      },
      createdAt: {
        type: DataTypes.DATE,
        allowNull: false,
        field: 'created_at',
      },
    },
    {
      sequelize,
      tableName: 'permissions',
      underscored: true,
      timestamps: true,
      updatedAt: false,
      indexes: [
        {
          name: 'idx_permissions_module',
          fields: ['module'],
        },
      ],
    }
  );

  return Permission;
}
