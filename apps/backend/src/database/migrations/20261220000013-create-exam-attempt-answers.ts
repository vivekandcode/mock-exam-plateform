import { DataTypes, type QueryInterface, type Transaction } from 'sequelize';

export async function up(queryInterface: QueryInterface, transaction: Transaction): Promise<void> {
  await queryInterface.createTable(
    'exam_attempt_answers',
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
        references: {
          model: 'exam_attempts',
          key: 'id',
        },
        onDelete: 'CASCADE',
      },
      question_id: {
        type: DataTypes.UUID,
        allowNull: false,
        references: {
          model: 'questions',
          key: 'id',
        },
        onDelete: 'RESTRICT',
      },
      selected_option_id: {
        type: DataTypes.UUID,
        allowNull: true,
        defaultValue: null,
        references: {
          model: 'question_options',
          key: 'id',
        },
        onDelete: 'SET NULL',
      },
      is_marked_review: {
        type: DataTypes.BOOLEAN,
        allowNull: false,
        defaultValue: false,
      },
      answered_at: {
        type: DataTypes.DATE,
        allowNull: true,
        defaultValue: null,
      },
    },
    { transaction }
  );

  await queryInterface.addIndex('exam_attempt_answers', ['attempt_id', 'question_id'], {
    name: 'uq_exam_attempt_answers_attempt_question',
    unique: true,
    transaction,
  });
}

export async function down(
  queryInterface: QueryInterface,
  transaction: Transaction
): Promise<void> {
  await queryInterface.dropTable('exam_attempt_answers', { transaction });
}
