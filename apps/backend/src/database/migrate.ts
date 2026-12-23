import type { QueryInterface, Transaction } from 'sequelize';
import { sequelize } from './sequelize.js';
import * as createRoles from './migrations/20261220000001-create-roles.js';
import * as createPermissions from './migrations/20261220000002-create-permissions.js';
import * as createUsers from './migrations/20261220000003-create-users.js';
import * as createRolePermissions from './migrations/20261220000004-create-role-permissions.js';
import * as createExamPapers from './migrations/20261220000005-create-exam-papers.js';
import * as createExamPaperTranslations from './migrations/20261220000006-create-exam-paper-translations.js';
import * as createQuestions from './migrations/20261220000007-create-questions.js';
import * as createQuestionTranslations from './migrations/20261220000008-create-question-translations.js';
import * as createQuestionOptions from './migrations/20261220000009-create-question-options.js';
import * as createQuestionOptionTranslations from './migrations/20261220000010-create-question-option-translations.js';
import * as createExamPaperQuestions from './migrations/20261220000011-create-exam-paper-questions.js';
import * as createExamAttempts from './migrations/20261220000012-create-exam-attempts.js';
import * as createExamAttemptAnswers from './migrations/20261220000013-create-exam-attempt-answers.js';
import * as createExamResults from './migrations/20261220000014-create-exam-results.js';
import * as addExamMarkingFields from './migrations/20261221000015-add-exam-marking-fields.js';
import * as addSelfPublishedAndOwnExamPermissions from './migrations/20261221000016-add-self-published-and-own-exam-permissions.js';
import * as createNoticesAndNotifications from './migrations/20261221000017-create-notices-and-notifications.js';
import * as createFeedbackReports from './migrations/20261221000018-create-feedback-reports.js';
import * as createPasswordResetOtps from './migrations/20261223000019-create-password-reset-otps.js';

interface Migration {
  name: string;
  up: (queryInterface: QueryInterface, transaction: Transaction) => Promise<void>;
  down: (queryInterface: QueryInterface, transaction: Transaction) => Promise<void>;
}

const migrations: Migration[] = [
  { name: '20261220000001-create-roles', ...createRoles },
  { name: '20261220000002-create-permissions', ...createPermissions },
  { name: '20261220000003-create-users', ...createUsers },
  { name: '20261220000004-create-role-permissions', ...createRolePermissions },
  { name: '20261220000005-create-exam-papers', ...createExamPapers },
  { name: '20261220000006-create-exam-paper-translations', ...createExamPaperTranslations },
  { name: '20261220000007-create-questions', ...createQuestions },
  { name: '20261220000008-create-question-translations', ...createQuestionTranslations },
  { name: '20261220000009-create-question-options', ...createQuestionOptions },
  { name: '20261220000010-create-question-option-translations', ...createQuestionOptionTranslations },
  { name: '20261220000011-create-exam-paper-questions', ...createExamPaperQuestions },
  { name: '20261220000012-create-exam-attempts', ...createExamAttempts },
  { name: '20261220000013-create-exam-attempt-answers', ...createExamAttemptAnswers },
  { name: '20261220000014-create-exam-results', ...createExamResults },
  { name: '20261221000015-add-exam-marking-fields', ...addExamMarkingFields },
  {
    name: '20261221000016-add-self-published-and-own-exam-permissions',
    ...addSelfPublishedAndOwnExamPermissions,
  },
  {
    name: '20261221000017-create-notices-and-notifications',
    ...createNoticesAndNotifications,
  },
  {
    name: '20261221000018-create-feedback-reports',
    ...createFeedbackReports,
  },
  {
    name: '20261223000019-create-password-reset-otps',
    ...createPasswordResetOtps,
  },
];

async function ensureMigrationsTable(): Promise<void> {
  if (!sequelize) throw new Error('DATABASE_URL is not configured.');
  await sequelize.query(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      name VARCHAR(255) PRIMARY KEY,
      applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
  `);
}

async function getAppliedMigrations(): Promise<string[]> {
  if (!sequelize) throw new Error('DATABASE_URL is not configured.');
  const [rows] = await sequelize.query(
    'SELECT name FROM schema_migrations ORDER BY name ASC;'
  );
  return (rows as Array<{ name: string }>).map((row) => row.name);
}

async function run(): Promise<void> {
  if (!sequelize) {
    console.error('DATABASE_URL is not set. Configure apps/backend/.env before running migrations.');
    process.exit(1);
  }

  const db = sequelize;
  const command = process.argv[2] ?? 'up';
  const queryInterface = db.getQueryInterface();

  try {
    await sequelize.authenticate();
    await ensureMigrationsTable();
    const applied = await getAppliedMigrations();

    if (command === 'status') {
      for (const migration of migrations) {
        const state = applied.includes(migration.name) ? 'APPLIED' : 'PENDING';
        console.log(`[${state}] ${migration.name}`);
      }
      return;
    }

    if (command === 'up') {
      const pending = migrations.filter((m) => !applied.includes(m.name));
      if (pending.length === 0) {
        console.log('No pending migrations.');
        return;
      }

      for (const migration of pending) {
        console.log(`Applying: ${migration.name}`);
        await db.transaction(async (transaction) => {
          await migration.up(queryInterface, transaction);
          await db.query('INSERT INTO schema_migrations (name) VALUES (:name);', {
            replacements: { name: migration.name },
            transaction,
          });
        });
        console.log(`Applied:  ${migration.name}`);
      }
      return;
    }

    if (command === 'down') {
      const lastApplied = applied[applied.length - 1];
      if (!lastApplied) {
        console.log('No applied migrations to revert.');
        return;
      }

      const migration = migrations.find((m) => m.name === lastApplied);
      if (!migration) {
        throw new Error(`Migration file not found for: ${lastApplied}`);
      }

      console.log(`Reverting: ${migration.name}`);
      await db.transaction(async (transaction) => {
        await migration.down(queryInterface, transaction);
        await db.query('DELETE FROM schema_migrations WHERE name = :name;', {
          replacements: { name: migration.name },
          transaction,
        });
      });
      console.log(`Reverted:  ${migration.name}`);
      return;
    }

    if (command === 'down:all') {
      if (applied.length === 0) {
        console.log('No applied migrations to revert.');
        return;
      }

      for (let i = applied.length - 1; i >= 0; i--) {
        const migrationName = applied[i]!;
        const migration = migrations.find((m) => m.name === migrationName);
        if (!migration) {
          throw new Error(`Migration file not found for: ${migrationName}`);
        }

        console.log(`Reverting: ${migration.name}`);
        await db.transaction(async (transaction) => {
          await migration.down(queryInterface, transaction);
          await db.query('DELETE FROM schema_migrations WHERE name = :name;', {
            replacements: { name: migration.name },
            transaction,
          });
        });
        console.log(`Reverted:  ${migration.name}`);
      }
      return;
    }

    console.error(`Unknown command: "${command}". Use "up", "down", "down:all", or "status".`);
    process.exit(1);
  } finally {
    await sequelize.close();
  }
}

run().catch((error: unknown) => {
  console.error('Migration failed:', error);
  process.exit(1);
});
