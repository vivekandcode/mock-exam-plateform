import { DataTypes, type QueryInterface, type Transaction } from 'sequelize';

export async function up(queryInterface: QueryInterface, transaction: Transaction): Promise<void> {
  await queryInterface.createTable(
    'question_options',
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
      display_order: {
        type: DataTypes.SMALLINT,
        allowNull: false,
      },
      is_correct: {
        type: DataTypes.BOOLEAN,
        allowNull: false,
        defaultValue: false,
      },
      image_url: {
        type: DataTypes.TEXT,
        allowNull: true,
        defaultValue: null,
      },
    },
    { transaction }
  );

  await queryInterface.addIndex('question_options', ['question_id', 'display_order'], {
    name: 'uq_question_options_question_order',
    unique: true,
    transaction,
  });
}

export async function down(
  queryInterface: QueryInterface,
  transaction: Transaction
): Promise<void> {
  await queryInterface.dropTable('question_options', { transaction });
}
