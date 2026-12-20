import bcrypt from 'bcrypt';
import { col, fn, where } from 'sequelize';
import { Permission, Role, RolePermission, User, sequelize } from './sequelize.js';

const ROOT_ROLE_NAME = 'ROOT';
const ROOT_EMAIL = 'superadmin@yopmail.com';
const ROOT_FIRST_NAME = 'Super';
const ROOT_LAST_NAME = 'Admin';
const ROOT_PASSWORD = 'superadmin@123';
const SALT_ROUNDS = 10;

async function seedRootAdmin(): Promise<void> {
  if (!sequelize) {
    console.error('DATABASE_URL is not set. Configure apps/backend/.env before seeding.');
    process.exit(1);
  }

  try {
    await sequelize.authenticate();

    // Ensure hidden ROOT role exists
    const [rootRole] = await Role.findOrCreate({
      where: { name: ROOT_ROLE_NAME },
      defaults: {
        name: ROOT_ROLE_NAME,
        description: 'Hidden root administrator role with unrestricted access',
        isSystem: true,
      },
    });

    // Ensure all existing permissions are granted to ROOT
    const allPermissions = await Permission.findAll();
    for (const permission of allPermissions) {
      await RolePermission.findOrCreate({
        where: { roleId: rootRole.id, permissionId: permission.id },
        defaults: { roleId: rootRole.id, permissionId: permission.id },
      });
    }

    // Ensure root admin user exists
    const normalizedEmail = ROOT_EMAIL.toLowerCase();
    const existingUser = await User.findOne({
      where: where(fn('LOWER', col('email')), normalizedEmail),
      paranoid: false,
    });

    if (existingUser) {
      if (existingUser.deletedAt) {
        await existingUser.restore();
      }
      await existingUser.update({
        firstName: ROOT_FIRST_NAME,
        lastName: ROOT_LAST_NAME,
        roleId: rootRole.id,
        isActive: true,
        isEmailVerified: true,
      });
      console.log(`Root admin already existed and was ensured: ${ROOT_EMAIL}`);
    } else {
      const passwordHash = await bcrypt.hash(ROOT_PASSWORD, SALT_ROUNDS);
      await User.create({
        firstName: ROOT_FIRST_NAME,
        lastName: ROOT_LAST_NAME,
        email: normalizedEmail,
        passwordHash,
        roleId: rootRole.id,
        preferredLanguage: 'en',
        isActive: true,
        isEmailVerified: true,
      });
      console.log(`Root admin created: ${ROOT_EMAIL}`);
    }
  } finally {
    await sequelize.close();
  }
}

seedRootAdmin().catch((error: unknown) => {
  console.error('Root admin seed failed:', error);
  process.exit(1);
});
