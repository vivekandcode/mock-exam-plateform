import { z } from 'zod';

export const healthCheckResponseSchema = z.object({
  status: z.enum(['ok', 'error']),
  message: z.string(),
  timestamp: z.string().datetime(),
});

export type HealthCheckResponse = z.infer<typeof healthCheckResponseSchema>;

export const supportedLanguageSchema = z.enum(['en', 'gu']);
export const examStatusSchema = z.enum(['DRAFT', 'PUBLISHED', 'ARCHIVED']);
export const difficultyLevelSchema = z.enum(['EASY', 'MEDIUM', 'HARD']);

export const registerSchema = z
  .object({
    firstName: z.string().trim().min(1, 'First name is required').max(80),
    lastName: z.string().trim().min(1, 'Last name is required').max(80),
    email: z.string().trim().email('Please enter a valid email address').max(255),
    password: z.string().min(8, 'Password must be at least 8 characters').max(100),
    confirmPassword: z.string().optional(),
    preferredLanguage: supportedLanguageSchema.optional().default('en'),
  })
  .refine(
    (data) => data.confirmPassword === undefined || data.password === data.confirmPassword,
    {
      message: 'Passwords do not match',
      path: ['confirmPassword'],
    }
  );

export type RegisterInput = z.infer<typeof registerSchema>;

export const loginSchema = z.object({
  email: z.string().trim().email('Please enter a valid email address').max(255),
  password: z.string().min(1, 'Password is required'),
});

export type LoginInput = z.infer<typeof loginSchema>;

export const refreshTokenSchema = z.object({
  refreshToken: z.string().min(1, 'Refresh token is required'),
});

export type RefreshTokenInput = z.infer<typeof refreshTokenSchema>;

// Roles & Permissions
export const updateRolePermissionsSchema = z.object({
  permissionIds: z.array(z.string().uuid()),
});

export type UpdateRolePermissionsInput = z.infer<typeof updateRolePermissionsSchema>;

// Exam Papers
export const examPaperTranslationSchema = z.object({
  languageCode: supportedLanguageSchema,
  title: z.string().trim().min(1, 'Title is required').max(255),
  description: z.string().trim().optional().nullable(),
  instructions: z.string().trim().optional().nullable(),
});

export const createExamPaperSchema = z.object({
  slug: z
    .string()
    .trim()
    .min(2, 'Slug is required')
    .max(150)
    .regex(/^[a-z0-9-]+$/, 'Slug can only contain lowercase letters, numbers, and hyphens'),
  durationMinutes: z.coerce.number().int().min(1, 'Duration must be at least 1 minute'),
  totalMarks: z.coerce.number().min(0, 'Total marks cannot be negative'),
  passingMarks: z.coerce.number().min(0, 'Passing marks cannot be negative'),
  negativeMarking: z.boolean().default(false),
  status: examStatusSchema.default('DRAFT'),
  translations: z
    .object({
      en: examPaperTranslationSchema.omit({ languageCode: true }),
      gu: examPaperTranslationSchema.omit({ languageCode: true }),
    }),
});

export type CreateExamPaperInput = z.infer<typeof createExamPaperSchema>;

export const updateExamPaperSchema = createExamPaperSchema.partial();
export type UpdateExamPaperInput = z.infer<typeof updateExamPaperSchema>;

// Questions (4 mandatory options, bilingual en/gu)
export const questionOptionInputSchema = z.object({
  isCorrect: z.boolean(),
  imageUrl: z.string().trim().optional().nullable(),
  translations: z.object({
    en: z.string().trim().min(1, 'English option text is required'),
    gu: z.string().trim().min(1, 'Gujarati option text is required'),
  }),
});

export const createQuestionSchema = z.object({
  subject: z.string().trim().max(100).optional().nullable(),
  topic: z.string().trim().max(100).optional().nullable(),
  difficulty: difficultyLevelSchema.default('MEDIUM'),
  defaultMarks: z.coerce.number().min(0, 'Marks cannot be negative').default(1),
  negativeMarks: z.coerce.number().min(0, 'Negative marks cannot be negative').default(0),
  imageUrl: z.string().trim().optional().nullable(),
  isActive: z.boolean().default(true),
  examPaperId: z.string().uuid().optional().nullable(),
  translations: z.object({
    en: z.object({
      questionText: z.string().trim().min(1, 'English question text is required'),
      explanation: z.string().trim().optional().nullable(),
    }),
    gu: z.object({
      questionText: z.string().trim().min(1, 'Gujarati question text is required'),
      explanation: z.string().trim().optional().nullable(),
    }),
  }),
  options: z
    .array(questionOptionInputSchema)
    .length(4, 'Exactly 4 options are required')
    .refine(
      (options) => options.filter((o) => o.isCorrect).length === 1,
      'Exactly one option must be marked as correct'
    ),
});

export type CreateQuestionInput = z.infer<typeof createQuestionSchema>;

export const updateQuestionSchema = createQuestionSchema;
export type UpdateQuestionInput = z.infer<typeof updateQuestionSchema>;

export const assignQuestionsSchema = z.object({
  questions: z
    .array(
      z.object({
        questionId: z.string().uuid(),
        displayOrder: z.coerce.number().int().min(1).optional(),
        marks: z.coerce.number().min(0).optional().nullable(),
        negativeMarks: z.coerce.number().min(0).optional().nullable(),
      })
    )
    .min(1, 'Select at least one question'),
});

export type AssignQuestionsInput = z.infer<typeof assignQuestionsSchema>;

// Exam Attempts
export const startAttemptSchema = z.object({
  examPaperId: z.string().uuid('Invalid exam paper ID'),
});

export type StartAttemptInput = z.infer<typeof startAttemptSchema>;

export const saveAttemptAnswerSchema = z.object({
  questionId: z.string().uuid('Invalid question ID'),
  selectedOptionId: z.string().uuid('Invalid option ID').nullable().optional(),
  isMarkedReview: z.boolean().optional(),
});

export type SaveAttemptAnswerInput = z.infer<typeof saveAttemptAnswerSchema>;
