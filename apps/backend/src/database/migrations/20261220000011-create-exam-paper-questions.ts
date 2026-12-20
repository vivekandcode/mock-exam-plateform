import { DataTypes, type QueryInterface, type Transaction } from 'sequelize';

export async function up(queryInterface: QueryInterface, transaction: Transaction): Promise<void> {
  await queryInterface.createTable(
    'exam_paper_questions',
    {
      exam_paper_id: {
        type: DataTypes.UUID,
        allowNull: false,
        primaryKey: true,
        references: {
          model: 'exam_papers',
          key: 'id',
        },
        onDelete: 'CASCADE',
      },
      question_id: {
        type: DataTypes.UUID,
        allowNull: false,
        primaryKey: true,
        references: {
          model: 'questions',
          key: 'id',
        },
        onDelete: 'RESTRICT',
      },
      display_order: {
        type: DataTypes.INTEGER,
        allowNull: false,
      },
      marks: {
        type: DataTypes.DECIMAL(6, 2),
        allowNull: true,
        defaultValue: null,
      },
      negative_marks: {
        type: DataTypes.DECIMAL(6, 2),
        allowNull: true,
        defaultValue: null,
      },
    },
    { transaction }
  );

  await queryInterface.addIndex('exam_paper_questions', ['exam_paper_id', 'display_order'], {
    name: 'uq_exam_paper_questions_paper_order',
    unique: true,
    transaction,
  });
}

export async function down(
  queryInterface: QueryInterface,
  transaction: Transaction
): Promise<void> {
  await queryInterface.dropTable('exam_paper_questions', { transaction });
}
