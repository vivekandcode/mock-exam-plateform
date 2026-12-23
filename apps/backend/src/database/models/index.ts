import type { Sequelize } from 'sequelize';
import { initExamAttemptModel, ExamAttempt, type AttemptStatus } from './examAttempt.model.js';
import { initExamAttemptAnswerModel, ExamAttemptAnswer } from './examAttemptAnswer.model.js';
import { initExamPaperModel, ExamPaper, type ExamStatus } from './examPaper.model.js';
import { initExamPaperQuestionModel, ExamPaperQuestion } from './examPaperQuestion.model.js';
import {
  initExamPaperTranslationModel,
  ExamPaperTranslation,
} from './examPaperTranslation.model.js';
import { initExamResultModel, ExamResult } from './examResult.model.js';
import { initNoticeModel, Notice } from './notice.model.js';
import {
  initNotificationModel,
  Notification,
  type NotificationType,
} from './notification.model.js';
import {
  initFeedbackReportModel,
  FeedbackReport,
  type FeedbackReportType,
  type FeedbackReportStatus,
} from './feedbackReport.model.js';
import { initPasswordResetOtpModel, PasswordResetOtp } from './passwordResetOtp.model.js';
import { initPermissionModel, Permission } from './permission.model.js';
import { initQuestionModel, Question, type DifficultyLevel } from './question.model.js';
import { initQuestionOptionModel, QuestionOption } from './questionOption.model.js';
import {
  initQuestionOptionTranslationModel,
  QuestionOptionTranslation,
} from './questionOptionTranslation.model.js';
import { initQuestionTranslationModel, QuestionTranslation } from './questionTranslation.model.js';
import { initRoleModel, Role } from './role.model.js';
import { initRolePermissionModel, RolePermission } from './rolePermission.model.js';
import { initUserModel, User, type SupportedLanguage } from './user.model.js';

let initialized = false;

export function initModels(sequelize: Sequelize): void {
  if (initialized) return;

  // Auth & RBAC
  initRoleModel(sequelize);
  initPermissionModel(sequelize);
  initRolePermissionModel(sequelize);
  initUserModel(sequelize);

  // Shared Exam Catalog (user-free)
  initExamPaperModel(sequelize);
  initExamPaperTranslationModel(sequelize);
  initQuestionModel(sequelize);
  initQuestionTranslationModel(sequelize);
  initQuestionOptionModel(sequelize);
  initQuestionOptionTranslationModel(sequelize);
  initExamPaperQuestionModel(sequelize);

  // User-specific Attempts & Results
  initExamAttemptModel(sequelize);
  initExamAttemptAnswerModel(sequelize);
  initExamResultModel(sequelize);

  // Notices & Notifications
  initNoticeModel(sequelize);
  initNotificationModel(sequelize);

  // Feedback Reports (Bugs & Improvements)
  initFeedbackReportModel(sequelize);

  // Password Reset OTPs
  initPasswordResetOtpModel(sequelize);

  // Role <-> User (1:N)
  Role.hasMany(User, { foreignKey: 'role_id', as: 'users', onDelete: 'RESTRICT' });
  User.belongsTo(Role, { foreignKey: 'role_id', as: 'role' });

  // Role <-> Permission (M:N)
  Role.belongsToMany(Permission, {
    through: RolePermission,
    foreignKey: 'role_id',
    otherKey: 'permission_id',
    as: 'permissions',
  });
  Permission.belongsToMany(Role, {
    through: RolePermission,
    foreignKey: 'permission_id',
    otherKey: 'role_id',
    as: 'roles',
  });

  // ExamPaper <-> ExamPaperTranslation (1:N)
  ExamPaper.hasMany(ExamPaperTranslation, {
    foreignKey: 'exam_paper_id',
    as: 'translations',
    onDelete: 'CASCADE',
  });
  ExamPaperTranslation.belongsTo(ExamPaper, {
    foreignKey: 'exam_paper_id',
    as: 'examPaper',
  });

  // Question <-> QuestionTranslation (1:N)
  Question.hasMany(QuestionTranslation, {
    foreignKey: 'question_id',
    as: 'translations',
    onDelete: 'CASCADE',
  });
  QuestionTranslation.belongsTo(Question, {
    foreignKey: 'question_id',
    as: 'question',
  });

  // Question <-> QuestionOption (1:N)
  Question.hasMany(QuestionOption, {
    foreignKey: 'question_id',
    as: 'options',
    onDelete: 'CASCADE',
  });
  QuestionOption.belongsTo(Question, {
    foreignKey: 'question_id',
    as: 'question',
  });

  // QuestionOption <-> QuestionOptionTranslation (1:N)
  QuestionOption.hasMany(QuestionOptionTranslation, {
    foreignKey: 'option_id',
    as: 'translations',
    onDelete: 'CASCADE',
  });
  QuestionOptionTranslation.belongsTo(QuestionOption, {
    foreignKey: 'option_id',
    as: 'option',
  });

  // ExamPaper <-> Question (M:N)
  ExamPaper.belongsToMany(Question, {
    through: ExamPaperQuestion,
    foreignKey: 'exam_paper_id',
    otherKey: 'question_id',
    as: 'questions',
  });
  Question.belongsToMany(ExamPaper, {
    through: ExamPaperQuestion,
    foreignKey: 'question_id',
    otherKey: 'exam_paper_id',
    as: 'examPapers',
  });

  // User / ExamPaper <-> ExamAttempt (1:N)
  User.hasMany(ExamAttempt, { foreignKey: 'user_id', as: 'examAttempts', onDelete: 'CASCADE' });
  ExamAttempt.belongsTo(User, { foreignKey: 'user_id', as: 'user' });

  ExamPaper.hasMany(ExamAttempt, {
    foreignKey: 'exam_paper_id',
    as: 'attempts',
    onDelete: 'RESTRICT',
  });
  ExamAttempt.belongsTo(ExamPaper, { foreignKey: 'exam_paper_id', as: 'examPaper' });

  // ExamAttempt <-> ExamAttemptAnswer (1:N)
  ExamAttempt.hasMany(ExamAttemptAnswer, {
    foreignKey: 'attempt_id',
    as: 'answers',
    onDelete: 'CASCADE',
  });
  ExamAttemptAnswer.belongsTo(ExamAttempt, { foreignKey: 'attempt_id', as: 'attempt' });
  ExamAttemptAnswer.belongsTo(Question, { foreignKey: 'question_id', as: 'question' });
  ExamAttemptAnswer.belongsTo(QuestionOption, {
    foreignKey: 'selected_option_id',
    as: 'selectedOption',
  });

  // ExamAttempt <-> ExamResult (1:1)
  ExamAttempt.hasOne(ExamResult, {
    foreignKey: 'attempt_id',
    as: 'result',
    onDelete: 'CASCADE',
  });
  ExamResult.belongsTo(ExamAttempt, { foreignKey: 'attempt_id', as: 'attempt' });

  User.hasMany(ExamResult, { foreignKey: 'user_id', as: 'examResults', onDelete: 'CASCADE' });
  ExamResult.belongsTo(User, { foreignKey: 'user_id', as: 'user' });

  ExamPaper.hasMany(ExamResult, {
    foreignKey: 'exam_paper_id',
    as: 'results',
    onDelete: 'RESTRICT',
  });
  ExamResult.belongsTo(ExamPaper, { foreignKey: 'exam_paper_id', as: 'examPaper' });

  // Notices & Notifications
  User.hasMany(Notice, { foreignKey: 'created_by', as: 'notices', onDelete: 'SET NULL' });
  Notice.belongsTo(User, { foreignKey: 'created_by', as: 'author' });

  User.hasMany(Notification, { foreignKey: 'user_id', as: 'notifications', onDelete: 'CASCADE' });
  Notification.belongsTo(User, { foreignKey: 'user_id', as: 'user' });

  // Feedback Reports
  User.hasMany(FeedbackReport, {
    foreignKey: 'user_id',
    as: 'feedbackReports',
    onDelete: 'CASCADE',
  });
  FeedbackReport.belongsTo(User, { foreignKey: 'user_id', as: 'reporter' });
  FeedbackReport.belongsTo(User, { foreignKey: 'responded_by', as: 'responder' });

  // Password Reset OTPs
  User.hasMany(PasswordResetOtp, {
    foreignKey: 'user_id',
    as: 'passwordResetOtps',
    onDelete: 'CASCADE',
  });
  PasswordResetOtp.belongsTo(User, { foreignKey: 'user_id', as: 'user' });

  initialized = true;
}

export {
  Role,
  Permission,
  RolePermission,
  User,
  ExamPaper,
  ExamPaperTranslation,
  Question,
  QuestionTranslation,
  QuestionOption,
  QuestionOptionTranslation,
  ExamPaperQuestion,
  ExamAttempt,
  ExamAttemptAnswer,
  ExamResult,
  Notice,
  Notification,
  FeedbackReport,
  PasswordResetOtp,
};
export type {
  SupportedLanguage,
  ExamStatus,
  DifficultyLevel,
  AttemptStatus,
  NotificationType,
  FeedbackReportType,
  FeedbackReportStatus,
};
