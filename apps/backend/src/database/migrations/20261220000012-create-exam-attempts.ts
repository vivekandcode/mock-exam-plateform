import { DataTypes, type QueryInterface, type Transaction } from 'sequelize';

export async function up(queryInterface: QueryInterface, transaction: Transaction): Promise<void> {
  await queryInterface.createTable(
    'exam_attempts',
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
      exam_paper_id: {
        type: DataTypes.UUID,
        allowNull: false,
        references: {
          model: 'exam_papers',
          key: 'id',
        },
        onDelete: 'RESTRICT',
      },
      status: {
        type: DataTypes.ENUM('IN_PROGRESS', 'SUBMITTED', 'EXPIRED'),
        allowNull: false,
        defaultValue: 'IN_PROGRESS',
      },
      started_at: {
        type: DataTypes.DATE,
        allowNull: false,
        defaultValue: queryInterface.sequelize.literal('NOW()'),
      },
      expires_at: {
        type: DataTypes.DATE,
        allowNull: false,
      },
      submitted_at: {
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
    },
    { transaction }
  );

  await queryInterface.addIndex('exam_attempts', ['user_id', 'exam_paper_id'], {
    name: 'idx_exam_attempts_user_paper',
    transaction,
  });
}

export async function down(
  queryInterface: QueryInterface,
  transaction: Transaction
): Promise<void> {
  await queryInterface.dropTable('exam_attempts', { transaction });
  await queryInterface.sequelize.query('DROP TYPE IF EXISTS "enum_exam_attempts_status";', {
    transaction,
  });
}
