import { DataTypes, type QueryInterface, type Transaction } from 'sequelize';

export async function up(queryInterface: QueryInterface, transaction: Transaction): Promise<void> {
  await queryInterface.createTable(
    'questions',
    {
      id: {
        type: DataTypes.UUID,
        defaultValue: DataTypes.UUIDV4,
        primaryKey: true,
        allowNull: false,
      },
      subject: {
        type: DataTypes.STRING(100),
        allowNull: true,
        defaultValue: null,
      },
      topic: {
        type: DataTypes.STRING(100),
        allowNull: true,
        defaultValue: null,
      },
      difficulty: {
        type: DataTypes.ENUM('EASY', 'MEDIUM', 'HARD'),
        allowNull: false,
        defaultValue: 'MEDIUM',
      },
      default_marks: {
        type: DataTypes.DECIMAL(6, 2),
        allowNull: false,
        defaultValue: 1.0,
      },
      negative_marks: {
        type: DataTypes.DECIMAL(6, 2),
        allowNull: false,
        defaultValue: 0.0,
      },
      image_url: {
        type: DataTypes.TEXT,
        allowNull: true,
        defaultValue: null,
      },
      is_active: {
        type: DataTypes.BOOLEAN,
        allowNull: false,
        defaultValue: true,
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
      updated_by: {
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
}

export async function down(
  queryInterface: QueryInterface,
  transaction: Transaction
): Promise<void> {
  await queryInterface.dropTable('questions', { transaction });
  await queryInterface.sequelize.query('DROP TYPE IF EXISTS "enum_questions_difficulty";', {
    transaction,
  });
}
