import { Permission, Role, RolePermission, sequelize } from './sequelize.js';

const ROLES = [
  {
    name: 'ADMIN',
    description: 'Full administrative access to the platform',
    isSystem: true,
  },
  {
    name: 'USER',
    description: 'Standard candidate access to take exams and view own results',
    isSystem: true,
  },
] as const;

const PERMISSIONS = [
  { name: 'users:read', module: 'users', description: 'View user accounts' },
  { name: 'users:manage', module: 'users', description: 'Create, update, or suspend user accounts' },
  { name: 'roles:read', module: 'roles', description: 'View roles and permissions' },
  { name: 'roles:manage', module: 'roles', description: 'Manage roles and permissions' },
  { name: 'exams:read', module: 'exams', description: 'View available exams' },
  { name: 'exams:create', module: 'exams', description: 'Create new exams' },
  { name: 'exams:update', module: 'exams', description: 'Edit existing exams' },
  { name: 'exams:delete', module: 'exams', description: 'Delete exams' },
  { name: 'exams:read_own', module: 'exams', description: 'View exams created by yourself' },
  { name: 'exams:create_own', module: 'exams', description: 'Create your own exams' },
  { name: 'exams:update_own', module: 'exams', description: 'Edit exams created by yourself' },
  { name: 'exams:delete_own', module: 'exams', description: 'Delete exams created by yourself' },
  { name: 'questions:read', module: 'questions', description: 'View questions in the question bank' },
  { name: 'questions:create', module: 'questions', description: 'Create new questions' },
  { name: 'questions:update', module: 'questions', description: 'Edit existing questions' },
  { name: 'questions:delete', module: 'questions', description: 'Delete questions' },
  { name: 'imports:execute', module: 'imports', description: 'Bulk import questions from Excel' },
  { name: 'attempts:create', module: 'attempts', description: 'Start and submit exam attempts' },
  { name: 'results:read_own', module: 'results', description: 'View own exam results' },
  { name: 'results:read_all', module: 'results', description: 'View all users exam results and analytics' },
  {
    name: 'notices:manage',
    module: 'notices',
    description: 'Create, edit, and delete notice board announcements',
  },
  {
    name: 'reports:manage',
    module: 'reports',
    description: 'View, update status, and respond to bug reports and improvements',
  },
] as const;

const USER_PERMISSIONS = new Set([
  'exams:read',
  'exams:read_own',
  'exams:create_own',
  'exams:update_own',
  'exams:delete_own',
  'attempts:create',
  'results:read_own',
]);

async function seed(): Promise<void> {
  if (!sequelize) {
    console.error('DATABASE_URL is not set. Configure apps/backend/.env before seeding.');
    process.exit(1);
  }

  try {
    await sequelize.authenticate();

    // Upsert roles
    const roleMap = new Map<string, Role>();
    for (const roleData of ROLES) {
      const [role] = await Role.findOrCreate({
        where: { name: roleData.name },
        defaults: roleData,
      });
      roleMap.set(role.name, role);
    }

    // Upsert permissions
    const permissionList: Permission[] = [];
    for (const permData of PERMISSIONS) {
      const [permission] = await Permission.findOrCreate({
        where: { name: permData.name },
        defaults: permData,
      });
      permissionList.push(permission);
    }

    const adminRole = roleMap.get('ADMIN');
    const userRole = roleMap.get('USER');

    if (adminRole) {
      for (const permission of permissionList) {
        await RolePermission.findOrCreate({
          where: { roleId: adminRole.id, permissionId: permission.id },
          defaults: { roleId: adminRole.id, permissionId: permission.id },
        });
      }
    }

    if (userRole) {
      for (const permission of permissionList) {
        if (USER_PERMISSIONS.has(permission.name)) {
          await RolePermission.findOrCreate({
            where: { roleId: userRole.id, permissionId: permission.id },
            defaults: { roleId: userRole.id, permissionId: permission.id },
          });
        }
      }
    }

    console.log(
      `Seed complete: ${ROLES.length} roles, ${PERMISSIONS.length} permissions, and role-permission mappings ensured.`
    );
  } finally {
    await sequelize.close();
  }
}

seed().catch((error: unknown) => {
  console.error('Seed failed:', error);
  process.exit(1);
});
