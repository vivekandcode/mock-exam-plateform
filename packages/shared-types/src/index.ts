export type UserRole = 'ROOT' | 'ADMIN' | 'USER';

export type SupportedLanguage = 'en' | 'gu';

export type ExamStatus = 'DRAFT' | 'SELF_PUBLISHED' | 'PUBLISHED' | 'ARCHIVED';

export type DifficultyLevel = 'EASY' | 'MEDIUM' | 'HARD';

export type AttemptStatus = 'IN_PROGRESS' | 'SUBMITTED' | 'EXPIRED';

export interface AuthUser {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  role: UserRole;
  permissions: string[];
  preferredLanguage: SupportedLanguage;
  isActive: boolean;
  isEmailVerified: boolean;
}

export interface AuthResponse {
  user: AuthUser;
  accessToken: string;
  refreshToken: string;
}

export interface UserSummaryDto {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  roleId: string;
  role: UserRole;
  preferredLanguage: SupportedLanguage;
  isActive: boolean;
  isEmailVerified: boolean;
  lastLoginAt: string | null;
  createdAt?: string;
  updatedAt?: string;
}

export interface PermissionDto {
  id: string;
  name: string;
  module: string;
  description: string | null;
}

export interface RoleWithPermissionsDto {
  id: string;
  name: string;
  description: string | null;
  isSystem: boolean;
  permissionIds: string[];
  permissions: PermissionDto[];
}

export interface ExamPaperTranslationDto {
  languageCode: SupportedLanguage;
  title: string;
  description: string | null;
  instructions: string | null;
}

export interface QuestionOptionTranslationDto {
  languageCode: SupportedLanguage;
  optionText: string;
  imageUrl?: string | null;
}

export interface QuestionOptionDto {
  id: string;
  displayOrder: number;
  isCorrect: boolean;
  imageUrl?: string | null;
  translations: QuestionOptionTranslationDto[];
}

export interface QuestionTranslationDto {
  languageCode: SupportedLanguage;
  questionText: string;
  explanation: string | null;
  imageUrl?: string | null;
}

export interface QuestionDto {
  id: string;
  subject: string | null;
  topic: string | null;
  difficulty: DifficultyLevel;
  imageUrl?: string | null;
  isActive: boolean;
  translations: QuestionTranslationDto[];
  options: QuestionOptionDto[];
  createdAt?: string;
  updatedAt?: string;
}

export interface ExamPaperQuestionDto {
  questionId: string;
  displayOrder: number;
  question: QuestionDto;
}

export interface ExamPaperDto {
  id: string;
  slug: string;
  durationMinutes: number;
  totalMarks: number;
  passingMarks: number;
  marksPerQuestion: number;
  negativeMarking: boolean;
  negativeMarks: number;
  status: ExamStatus;
  publishedAt: string | null;
  createdBy?: string | null;
  translations: ExamPaperTranslationDto[];
  questionCount?: number;
  questions?: ExamPaperQuestionDto[];
  createdAt?: string;
  updatedAt?: string;
  deletedAt?: string | null;
}

export interface PermanentDeleteExamResultDto {
  deletedQuestionsCount: number;
  preservedSharedQuestionsCount: number;
  deletedResultsCount: number;
  deletedAttemptsCount: number;
  deletedImagesCount: number;
}

export interface ImportRowErrorDto {
  row: number;
  errors: string[];
}

export interface ImportQuestionsResultDto {
  totalRows: number;
  importedCount: number;
  assignedCount: number;
  errors: ImportRowErrorDto[];
}

// Live Exam Taking & Attempts
export interface AvailableExamDto {
  id: string;
  slug: string;
  durationMinutes: number;
  totalMarks: number;
  passingMarks: number;
  marksPerQuestion: number;
  negativeMarking: boolean;
  negativeMarks: number;
  translations: ExamPaperTranslationDto[];
  questionCount: number;
  ongoingAttempt: {
    id: string;
    startedAt: string;
    expiresAt: string;
    status: AttemptStatus;
  } | null;
}

export interface AttemptOptionDto {
  id: string;
  displayOrder: number;
  translations: Array<{
    languageCode: SupportedLanguage;
    optionText: string;
    imageUrl?: string | null;
  }>;
}

export interface AttemptQuestionDto {
  questionId: string;
  displayOrder: number;
  subject: string | null;
  topic: string | null;
  marks: number;
  negativeMarks: number;
  imageUrl?: string | null;
  translations: Array<{
    languageCode: SupportedLanguage;
    questionText: string;
    imageUrl?: string | null;
  }>;
  options: AttemptOptionDto[];
}

export interface AttemptAnswerDto {
  questionId: string;
  selectedOptionId: string | null;
  isMarkedReview: boolean;
  answeredAt: string | null;
}

export interface ExamAttemptSessionDto {
  id: string;
  examPaperId: string;
  status: AttemptStatus;
  startedAt: string;
  expiresAt: string;
  submittedAt: string | null;
  serverNow: string;
  examPaper: {
    id: string;
    slug: string;
    durationMinutes: number;
    totalMarks: number;
    passingMarks: number;
    marksPerQuestion: number;
    negativeMarking: boolean;
    negativeMarks: number;
    translations: ExamPaperTranslationDto[];
  };
  questions: AttemptQuestionDto[];
  answers: AttemptAnswerDto[];
}

export interface ExamResultDto {
  id: string;
  attemptId: string;
  examPaperId: string;
  attemptStatus: AttemptStatus;
  startedAt: string;
  submittedAt: string | null;
  totalQuestions: number;
  attemptedCount: number;
  correctCount: number;
  wrongCount: number;
  unansweredCount: number;
  marksObtained: number;
  totalMarks: number;
  percentage: number;
  isPassed: boolean;
  evaluatedAt: string;
  examPaper: {
    id: string;
    slug: string;
    translations: ExamPaperTranslationDto[];
  };
}

export interface ExamResultQuestionReviewDto {
  questionId: string;
  displayOrder: number;
  subject: string | null;
  topic: string | null;
  selectedOptionId: string | null;
  correctOptionId: string | null;
  isCorrect: boolean | null;
  translations: QuestionTranslationDto[];
  options: QuestionOptionDto[];
}

export interface MyAttemptHistoryDto {
  id: string;
  examPaperId: string;
  status: AttemptStatus;
  startedAt: string;
  expiresAt: string;
  submittedAt: string | null;
  examPaper: {
    id: string;
    slug: string;
    translations: ExamPaperTranslationDto[];
  };
  result: {
    marksObtained: number;
    totalMarks: number;
    percentage: number;
    isPassed: boolean;
  } | null;
}

export interface PaginationMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface PaginatedResponse<T> {
  items: T[];
  pagination: PaginationMeta;
}

export interface ApiResponse<T = unknown> {
  status: 'success' | 'error';
  message: string;
  data?: T;
  timestamp: string;
}

export type NotificationType = 'EXAM_PUBLISHED' | 'EXAM_COMPLETED' | 'NOTICE' | 'SYSTEM';

export interface NoticeDto {
  id: string;
  title: string;
  content: string;
  isActive: boolean;
  isPinned: boolean;
  createdBy: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface NotificationDto {
  id: string;
  userId: string;
  type: NotificationType;
  title: string;
  message: string;
  link: string | null;
  isRead: boolean;
  createdAt: string;
}

export interface NotificationsListResponseDto {
  items: NotificationDto[];
  unreadCount: number;
  pagination: PaginationMeta;
}

export interface DashboardSummaryDto {
  availableExamsCount: number;
  myAttemptsCount: number;
  completedAttemptsCount: number;
  unreadNotificationsCount: number;
  totalUsersCount?: number;
  totalExamsCount?: number;
  totalQuestionsCount?: number;
  notices: NoticeDto[];
  recentNotifications: NotificationDto[];
}

export type FeedbackReportType = 'BUG' | 'IMPROVEMENT';
export type FeedbackReportStatus =
  | 'NOT_REVIEWED'
  | 'IN_PROGRESS'
  | 'CONSIDERED_FOR_FUTURE'
  | 'REJECTED';

export interface FeedbackReportDto {
  id: string;
  userId: string;
  type: FeedbackReportType;
  title: string;
  description: string;
  status: FeedbackReportStatus;
  adminResponse: string | null;
  respondedBy: string | null;
  respondedAt: string | null;
  createdAt: string;
  updatedAt: string;
  reporter?: {
    id: string;
    firstName: string;
    lastName: string;
    email: string;
  };
  responder?: {
    id: string;
    firstName: string;
    lastName: string;
  } | null;
}
