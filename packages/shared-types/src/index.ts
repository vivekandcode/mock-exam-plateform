export type UserRole = 'ROOT' | 'ADMIN' | 'USER';

export type SupportedLanguage = 'en' | 'gu';

export type ExamStatus = 'DRAFT' | 'PUBLISHED' | 'ARCHIVED';

export type DifficultyLevel = 'EASY' | 'MEDIUM' | 'HARD';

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
  defaultMarks: number;
  negativeMarks: number;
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
  marks: number | null;
  negativeMarks: number | null;
  question: QuestionDto;
}

export interface ExamPaperDto {
  id: string;
  slug: string;
  durationMinutes: number;
  totalMarks: number;
  passingMarks: number;
  negativeMarking: boolean;
  status: ExamStatus;
  publishedAt: string | null;
  translations: ExamPaperTranslationDto[];
  questionCount?: number;
  questions?: ExamPaperQuestionDto[];
  createdAt?: string;
  updatedAt?: string;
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

export interface ApiResponse<T = unknown> {
  status: 'success' | 'error';
  message: string;
  data?: T;
  timestamp: string;
}
