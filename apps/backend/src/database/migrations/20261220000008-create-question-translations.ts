import { DataTypes, type QueryInterface, type Transaction } from 'sequelize';

export async function up(queryInterface: QueryInterface, transaction: Transaction): Promise<void> {
  await queryInterface.createTable(
    'question_translations',
    {
      id: {
        type: DataTypes.UUID,
        defaultValue: DataTypes.UUIDV4,
        primaryKey: true,
        allowNull: false,
      },
      question_id: {
        type: DataTypes.UUID,
        allowNull: false,
        references: {
          model: 'questions',
          key: 'id',
        },
        onDelete: 'CASCADE',
      },
      language_code: {
        type: DataTypes.ENUM('en', 'gu'),
        allowNull: false,
      },
      question_text: {
        type: DataTypes.TEXT,
        allowNull: false,
      },
      explanation: {
        type: DataTypes.TEXT,
        allowNull: true,
        defaultValue: null,
      },
      image_url: {
        type: DataTypes.TEXT,
        allowNull: true,
        defaultValue: null,
      },
    },
    { transaction }
  );

  await queryInterface.addIndex('question_translations', ['question_id', 'language_code'], {
    name: 'uq_question_translations_question_lang',
    unique: true,
    transaction,
  });
}

export async function down(
  queryInterface: QueryInterface,
  transaction: Transaction
): Promise<void> {
  await queryInterface.dropTable('question_translations', { transaction });
  await queryInterface.sequelize.query(
    'DROP TYPE IF EXISTS "enum_question_translations_language_code";',
    { transaction }
  );
}
