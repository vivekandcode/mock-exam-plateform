import { DataTypes, type QueryInterface, type Transaction } from 'sequelize';

export async function up(queryInterface: QueryInterface, transaction: Transaction): Promise<void> {
  await queryInterface.createTable(
    'notices',
    {
      id: {
        type: DataTypes.UUID,
        defaultValue: DataTypes.UUIDV4,
        primaryKey: true,
        allowNull: false,
      },
      title: {
        type: DataTypes.STRING(200),
        allowNull: false,
      },
      content: {
        type: DataTypes.TEXT,
        allowNull: false,
      },
      is_active: {
        type: DataTypes.BOOLEAN,
        allowNull: false,
        defaultValue: true,
      },
      is_pinned: {
        type: DataTypes.BOOLEAN,
        allowNull: false,
        defaultValue: false,
      },
      created_by: {
        type: DataTypes.UUID,
        allowNull: true,
        defaultValue: null,
        references: {
          model: 'users',
          key: 'id',
        },
        onDelete: 'SET NULL',
      },
      created_at: {
        type: DataTypes.DATE,
        allowNull: false,
        defaultValue: queryInterface.sequelize.literal('NOW()'),
      },
      updated_at: {
        type: DataTypes.DATE,
        allowNull: false,
        defaultValue: queryInterface.sequelize.literal('NOW()'),
      },
      deleted_at: {
        type: DataTypes.DATE,
        allowNull: true,
        defaultValue: null,
      },
    },
    { transaction }
  );

  await queryInterface.addIndex('notices', ['is_active', 'is_pinned', 'created_at'], {
    name: 'idx_notices_active_pinned_created',
    transaction,
  });

  await queryInterface.createTable(
    'notifications',
    {
      id: {
        type: DataTypes.UUID,
        defaultValue: DataTypes.UUIDV4,
        primaryKey: true,
        allowNull: false,
      },
      user_id: {
        type: DataTypes.UUID,
        allowNull: false,
        references: {
          model: 'users',
          key: 'id',
        },
        onDelete: 'CASCADE',
      },
      type: {
        type: DataTypes.ENUM('EXAM_PUBLISHED', 'EXAM_COMPLETED', 'NOTICE', 'SYSTEM'),
        allowNull: false,
      },
      title: {
        type: DataTypes.STRING(200),
        allowNull: false,
      },
      message: {
        type: DataTypes.TEXT,
        allowNull: false,
      },
      link: {
        type: DataTypes.STRING(255),
        allowNull: true,
        defaultValue: null,
      },
      is_read: {
        type: DataTypes.BOOLEAN,
        allowNull: false,
        defaultValue: false,
      },
      created_at: {
        type: DataTypes.DATE,
        allowNull: false,
        defaultValue: queryInterface.sequelize.literal('NOW()'),
      },
      updated_at: {
        type: DataTypes.DATE,
        allowNull: false,
        defaultValue: queryInterface.sequelize.literal('NOW()'),
      },
    },
    { transaction }
  );

  await queryInterface.addIndex('notifications', ['user_id', 'is_read', 'created_at'], {
    name: 'idx_notifications_user_read_created',
    transaction,
  });

  // Add notices:manage permission and assign to ADMIN role
  await queryInterface.sequelize.query(
    `INSERT INTO permissions (id, name, module, description, created_at)
     VALUES (gen_random_uuid(), 'notices:manage', 'notices', 'Create, edit, and delete notice board announcements', NOW())
     ON CONFLICT (name) DO NOTHING;`,
    { transaction }
  );

  await queryInterface.sequelize.query(
    `INSERT INTO role_permissions (role_id, permission_id)
     SELECT r.id, p.id
     FROM roles r
     JOIN permissions p ON p.name = 'notices:manage'
     WHERE r.name = 'ADMIN'
     ON CONFLICT DO NOTHING;`,
    { transaction }
  );
}

export async function down(
  queryInterface: QueryInterface,
  transaction: Transaction
): Promise<void> {
  await queryInterface.sequelize.query(
    `DELETE FROM role_permissions
     WHERE permission_id IN (SELECT id FROM permissions WHERE name = 'notices:manage');`,
    { transaction }
  );
  await queryInterface.sequelize.query(`DELETE FROM permissions WHERE name = 'notices:manage';`, {
    transaction,
  });

  await queryInterface.dropTable('notifications', { transaction });
  await queryInterface.sequelize.query('DROP TYPE IF EXISTS "enum_notifications_type";', {
    transaction,
  });
  await queryInterface.dropTable('notices', { transaction });
}

