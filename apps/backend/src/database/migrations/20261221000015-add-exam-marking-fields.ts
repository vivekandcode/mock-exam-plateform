import { DataTypes, type QueryInterface, type Transaction } from 'sequelize';

export async function up(queryInterface: QueryInterface, transaction: Transaction): Promise<void> {
  await queryInterface.addColumn(
    'exam_papers',
    'marks_per_question',
    {
      type: DataTypes.DECIMAL(6, 2),
      allowNull: false,
      defaultValue: 1,
    },
    { transaction }
  );

  await queryInterface.addColumn(
    'exam_papers',
    'negative_marks',
    {
      type: DataTypes.DECIMAL(6, 2),
      allowNull: false,
      defaultValue: 0,
    },
    { transaction }
  );
}

export async function down(
  queryInterface: QueryInterface,
  transaction: Transaction
): Promise<void> {
  await queryInterface.removeColumn('exam_papers', 'negative_marks', { transaction });
  await queryInterface.removeColumn('exam_papers', 'marks_per_question', { transaction });
}

