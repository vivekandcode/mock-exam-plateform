import { DataTypes, type QueryInterface, type Transaction } from 'sequelize';

export async function up(queryInterface: QueryInterface, transaction: Transaction): Promise<void> {
  await queryInterface.createTable(
    'feedback_reports',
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
        type: DataTypes.ENUM('BUG', 'IMPROVEMENT'),
        allowNull: false,
      },
      title: {
        type: DataTypes.STRING(200),
        allowNull: false,
      },
      description: {
        type: DataTypes.TEXT,
        allowNull: false,
      },
      status: {
        type: DataTypes.ENUM('NOT_REVIEWED', 'IN_PROGRESS', 'CONSIDERED_FOR_FUTURE', 'REJECTED'),
        allowNull: false,
        defaultValue: 'NOT_REVIEWED',
      },
      admin_response: {
        type: DataTypes.TEXT,
        allowNull: true,
        defaultValue: null,
      },
      responded_by: {
        type: DataTypes.UUID,
        allowNull: true,
        defaultValue: null,
        references: {
          model: 'users',
          key: 'id',
        },
        onDelete: 'SET NULL',
      },
      responded_at: {
        type: DataTypes.DATE,
        allowNull: true,
        defaultValue: null,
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

  await queryInterface.addIndex('feedback_reports', ['user_id', 'created_at'], {
    name: 'idx_feedback_reports_user_created',
    transaction,
  });

  await queryInterface.addIndex('feedback_reports', ['status', 'type', 'created_at'], {
    name: 'idx_feedback_reports_status_type_created',
    transaction,
  });

  // Add reports:manage permission and grant to ADMIN role
  await queryInterface.sequelize.query(
    `INSERT INTO permissions (id, name, module, description, created_at)
     VALUES (gen_random_uuid(), 'reports:manage', 'reports', 'View, update status, and respond to bug reports and improvements', NOW())
     ON CONFLICT (name) DO NOTHING;`,
    { transaction }
  );

  await queryInterface.sequelize.query(
    `INSERT INTO role_permissions (role_id, permission_id)
     SELECT r.id, p.id
     FROM roles r
     JOIN permissions p ON p.name = 'reports:manage'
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
     WHERE permission_id IN (SELECT id FROM permissions WHERE name = 'reports:manage');`,
    { transaction }
  );
  await queryInterface.sequelize.query(`DELETE FROM permissions WHERE name = 'reports:manage';`, {
    transaction,
  });

  await queryInterface.dropTable('feedback_reports', { transaction });
  await queryInterface.sequelize.query('DROP TYPE IF EXISTS "enum_feedback_reports_type";', {
    transaction,
  });
  await queryInterface.sequelize.query('DROP TYPE IF EXISTS "enum_feedback_reports_status";', {
    transaction,
  });
}

