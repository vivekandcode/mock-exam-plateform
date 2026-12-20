import { DataTypes, type QueryInterface, type Transaction } from 'sequelize';

export async function up(queryInterface: QueryInterface, transaction: Transaction): Promise<void> {
  await queryInterface.createTable(
    'question_option_translations',
    {
      id: {
        type: DataTypes.UUID,
        defaultValue: DataTypes.UUIDV4,
        primaryKey: true,
        allowNull: false,
      },
      option_id: {
        type: DataTypes.UUID,
        allowNull: false,
        references: {
          model: 'question_options',
          key: 'id',
        },
        onDelete: 'CASCADE',
      },
      language_code: {
        type: DataTypes.ENUM('en', 'gu'),
        allowNull: false,
      },
      option_text: {
        type: DataTypes.TEXT,
        allowNull: false,
      },
      image_url: {
        type: DataTypes.TEXT,
        allowNull: true,
        defaultValue: null,
      },
    },
    { transaction }
  );

  await queryInterface.addIndex('question_option_translations', ['option_id', 'language_code'], {
    name: 'uq_question_option_translations_option_lang',
    unique: true,
    transaction,
  });
}

export async function down(
  queryInterface: QueryInterface,
  transaction: Transaction
): Promise<void> {
  await queryInterface.dropTable('question_option_translations', { transaction });
  await queryInterface.sequelize.query(
    'DROP TYPE IF EXISTS "enum_question_option_translations_language_code";',
    { transaction }
  );
}
