import { DataTypes, type QueryInterface, type Transaction } from 'sequelize';

export async function up(queryInterface: QueryInterface, transaction: Transaction): Promise<void> {
  await queryInterface.createTable(
    'exam_results',
    {
      id: {
        type: DataTypes.UUID,
        defaultValue: DataTypes.UUIDV4,
        primaryKey: true,
        allowNull: false,
      },
      attempt_id: {
        type: DataTypes.UUID,
        allowNull: false,
        unique: true,
        references: {
          model: 'exam_attempts',
          key: 'id',
        },
        onDelete: 'CASCADE',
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
      total_questions: {
        type: DataTypes.INTEGER,
        allowNull: false,
      },
      attempted_count: {
        type: DataTypes.INTEGER,
        allowNull: false,
      },
      correct_count: {
        type: DataTypes.INTEGER,
        allowNull: false,
      },
      wrong_count: {
        type: DataTypes.INTEGER,
        allowNull: false,
      },
      unanswered_count: {
        type: DataTypes.INTEGER,
        allowNull: false,
      },
      marks_obtained: {
        type: DataTypes.DECIMAL(8, 2),
        allowNull: false,
      },
      total_marks: {
        type: DataTypes.DECIMAL(8, 2),
        allowNull: false,
      },
      percentage: {
        type: DataTypes.DECIMAL(5, 2),
        allowNull: false,
      },
      is_passed: {
        type: DataTypes.BOOLEAN,
        allowNull: false,
      },
      evaluated_at: {
        type: DataTypes.DATE,
        allowNull: false,
        defaultValue: queryInterface.sequelize.literal('NOW()'),
      },
    },
    { transaction }
  );

  await queryInterface.addIndex('exam_results', ['user_id'], {
    name: 'idx_exam_results_user_id',
    transaction,
  });

  await queryInterface.addIndex('exam_results', ['exam_paper_id'], {
    name: 'idx_exam_results_exam_paper_id',
    transaction,
  });
}

export async function down(
  queryInterface: QueryInterface,
  transaction: Transaction
): Promise<void> {
  await queryInterface.dropTable('exam_results', { transaction });
}
