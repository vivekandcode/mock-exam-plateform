import type { QueryInterface, Transaction } from 'sequelize';

const OWN_EXAM_PERMISSIONS = [
  {
    name: 'exams:read_own',
    module: 'exams',
    description: 'View exams created by yourself',
  },
  {
    name: 'exams:create_own',
    module: 'exams',
    description: 'Create your own exams',
  },
  {
    name: 'exams:update_own',
    module: 'exams',
    description: 'Edit exams created by yourself',
  },
  {
    name: 'exams:delete_own',
    module: 'exams',
    description: 'Delete exams created by yourself',
  },
] as const;

export async function up(queryInterface: QueryInterface, transaction: Transaction): Promise<void> {
  await queryInterface.sequelize.query(
    `ALTER TYPE "enum_exam_papers_status" ADD VALUE IF NOT EXISTS 'SELF_PUBLISHED';`,
    { transaction }
  );

  for (const perm of OWN_EXAM_PERMISSIONS) {
    await queryInterface.sequelize.query(
      `INSERT INTO permissions (id, name, module, description, created_at)
       VALUES (gen_random_uuid(), :name, :module, :description, NOW())
       ON CONFLICT (name) DO NOTHING;`,
      {
        replacements: {
          name: perm.name,
          module: perm.module,
          description: perm.description,
        },
        transaction,
      }
    );
  }

  for (const roleName of ['ADMIN', 'USER']) {
    for (const perm of OWN_EXAM_PERMISSIONS) {
      await queryInterface.sequelize.query(
        `INSERT INTO role_permissions (role_id, permission_id)
         SELECT r.id, p.id
         FROM roles r
         JOIN permissions p ON p.name = :permName
         WHERE r.name = :roleName
         ON CONFLICT DO NOTHING;`,
        {
          replacements: { roleName, permName: perm.name },
          transaction,
        }
      );
    }
  }
}

export async function down(
  queryInterface: QueryInterface,
  transaction: Transaction
): Promise<void> {
  for (const perm of OWN_EXAM_PERMISSIONS) {
    await queryInterface.sequelize.query(
      `DELETE FROM role_permissions
       WHERE permission_id IN (SELECT id FROM permissions WHERE name = :permName);`,
      { replacements: { permName: perm.name }, transaction }
    );
    await queryInterface.sequelize.query(`DELETE FROM permissions WHERE name = :permName;`, {
      replacements: { permName: perm.name },
      transaction,
    });
  }
  // PostgreSQL does not support removing enum values safely in-place without recreating the type.
}
