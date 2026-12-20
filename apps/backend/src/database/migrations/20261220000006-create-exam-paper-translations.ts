import { DataTypes, type QueryInterface, type Transaction } from 'sequelize';

export async function up(queryInterface: QueryInterface, transaction: Transaction): Promise<void> {
  await queryInterface.createTable(
    'exam_paper_translations',
    {
      id: {
        type: DataTypes.UUID,
        defaultValue: DataTypes.UUIDV4,
        primaryKey: true,
        allowNull: false,
      },
      exam_paper_id: {
        type: DataTypes.UUID,
        allowNull: false,
        references: {
          model: 'exam_papers',
          key: 'id',
        },
        onDelete: 'CASCADE',
      },
      language_code: {
        type: DataTypes.ENUM('en', 'gu'),
        allowNull: false,
      },
      title: {
        type: DataTypes.STRING(255),
        allowNull: false,
      },
      description: {
        type: DataTypes.TEXT,
        allowNull: true,
        defaultValue: null,
      },
      instructions: {
        type: DataTypes.TEXT,
        allowNull: true,
        defaultValue: null,
      },
    },
    { transaction }
  );

  await queryInterface.addIndex('exam_paper_translations', ['exam_paper_id', 'language_code'], {
    name: 'uq_exam_paper_translations_paper_lang',
    unique: true,
    transaction,
  });
}

export async function down(
  queryInterface: QueryInterface,
  transaction: Transaction
): Promise<void> {
  await queryInterface.dropTable('exam_paper_translations', { transaction });
  await queryInterface.sequelize.query(
    'DROP TYPE IF EXISTS "enum_exam_paper_translations_language_code";',
    { transaction }
  );
}
