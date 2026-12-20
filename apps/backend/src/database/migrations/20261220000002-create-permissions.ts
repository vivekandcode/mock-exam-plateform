import { DataTypes, type QueryInterface, type Transaction } from 'sequelize';

export async function up(queryInterface: QueryInterface, transaction: Transaction): Promise<void> {
  await queryInterface.createTable(
    'permissions',
    {
      id: {
        type: DataTypes.UUID,
        defaultValue: DataTypes.UUIDV4,
        primaryKey: true,
        allowNull: false,
      },
      name: {
        type: DataTypes.STRING(100),
        allowNull: false,
        unique: true,
      },
      module: {
        type: DataTypes.STRING(50),
        allowNull: false,
      },
      description: {
        type: DataTypes.STRING(255),
        allowNull: true,
        defaultValue: null,
      },
      created_at: {
        type: DataTypes.DATE,
        allowNull: false,
        defaultValue: queryInterface.sequelize.literal('NOW()'),
      },
    },
    { transaction }
  );

  await queryInterface.addIndex('permissions', ['module'], {
    name: 'idx_permissions_module',
    transaction,
  });
}

export async function down(
  queryInterface: QueryInterface,
  transaction: Transaction
): Promise<void> {
  await queryInterface.dropTable('permissions', { transaction });
}
