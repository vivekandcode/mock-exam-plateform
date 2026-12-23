import { z } from 'zod';

export const healthCheckResponseSchema = z.object({
  status: z.enum(['ok', 'error']),
  message: z.string(),
  timestamp: z.string().datetime(),
});

export type HealthCheckResponse = z.infer<typeof healthCheckResponseSchema>;

export const supportedLanguageSchema = z.enum(['en', 'gu']);
export const examStatusSchema = z.enum(['DRAFT', 'SELF_PUBLISHED', 'PUBLISHED', 'ARCHIVED']);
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

// Forgot / Reset Password (OTP)
export const forgotPasswordSchema = z.object({
  email: z.string().trim().email('Please enter a valid email address').max(255),
});

export type ForgotPasswordInput = z.infer<typeof forgotPasswordSchema>;

export const verifyResetOtpSchema = z.object({
  email: z.string().trim().email('Please enter a valid email address').max(255),
  otp: z
    .string()
    .trim()
    .regex(/^\d{6}$/, 'OTP must be a 6-digit code'),
});

export type VerifyResetOtpInput = z.infer<typeof verifyResetOtpSchema>;

export const resetPasswordSchema = z
  .object({
    email: z.string().trim().email('Please enter a valid email address').max(255),
    otp: z
      .string()
      .trim()
      .regex(/^\d{6}$/, 'OTP must be a 6-digit code'),
    password: z.string().min(8, 'Password must be at least 8 characters').max(100),
    confirmPassword: z.string().min(1, 'Please confirm your password'),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: 'Passwords do not match',
    path: ['confirmPassword'],
  });

export type ResetPasswordInput = z.infer<typeof resetPasswordSchema>;

// Roles & Permissions
export const updateRolePermissionsSchema = z.object({
  permissionIds: z.array(z.string().uuid()),
});

export type UpdateRolePermissionsInput = z.infer<typeof updateRolePermissionsSchema>;

// Users management
export const updateUserSchema = z.object({
  firstName: z.string().trim().min(1, 'First name is required').max(80).optional(),
  lastName: z.string().trim().min(1, 'Last name is required').max(80).optional(),
  email: z.string().trim().email('Please enter a valid email address').max(255).optional(),
  roleId: z.string().uuid('Invalid role ID').optional(),
  preferredLanguage: supportedLanguageSchema.optional(),
  isActive: z.boolean().optional(),
});

export type UpdateUserInput = z.infer<typeof updateUserSchema>;

// Exam Papers
export const examPaperTranslationSchema = z.object({
  languageCode: supportedLanguageSchema,
  title: z.string().trim().max(255),
  description: z.string().trim().optional().nullable(),
  instructions: z.string().trim().optional().nullable(),
});

const examPaperTranslationsSchema = z
  .object({
    en: examPaperTranslationSchema.omit({ languageCode: true }).optional(),
    gu: examPaperTranslationSchema.omit({ languageCode: true }).optional(),
  })
  .refine(
    (translations) => Boolean(translations.en?.title?.trim() || translations.gu?.title?.trim()),
    { message: 'Please provide exam details in at least one language (English or Gujarati).' }
  );

const baseExamPaperSchema = z.object({
  slug: z
    .string()
    .trim()
    .min(2, 'Slug is required')
    .max(150)
    .regex(/^[a-z0-9-]+$/, 'Slug can only contain lowercase letters, numbers, and hyphens'),
  durationMinutes: z.coerce.number().int().min(1, 'Duration must be at least 1 minute'),
  totalMarks: z.coerce.number().min(0, 'Total marks cannot be negative'),
  passingMarks: z.coerce.number().min(0, 'Passing marks cannot be negative'),
  marksPerQuestion: z.coerce.number().min(0, 'Marks per question cannot be negative').default(1),
  negativeMarking: z.boolean().default(false),
  negativeMarks: z.coerce.number().min(0, 'Negative marks cannot be negative').default(0),
  status: examStatusSchema.default('DRAFT'),
  translations: examPaperTranslationsSchema,
});

export const createExamPaperSchema = baseExamPaperSchema;

export type CreateExamPaperInput = z.infer<typeof createExamPaperSchema>;

export const updateExamPaperSchema = baseExamPaperSchema.partial();
export type UpdateExamPaperInput = z.infer<typeof updateExamPaperSchema>;

// Questions (4 mandatory options, at least one language: en and/or gu)
export const questionOptionInputSchema = z.object({
  isCorrect: z.boolean(),
  imageUrl: z.string().trim().optional().nullable(),
  imageUrlEn: z.string().trim().optional().nullable(),
  imageUrlGu: z.string().trim().optional().nullable(),
  translations: z.object({
    en: z.string().trim().optional().default(''),
    gu: z.string().trim().optional().default(''),
  }),
});

export const createQuestionSchema = z
  .object({
    subject: z.string().trim().max(100).optional().nullable(),
    topic: z.string().trim().max(100).optional().nullable(),
    difficulty: difficultyLevelSchema.default('MEDIUM'),
    imageUrl: z.string().trim().optional().nullable(),
    isActive: z.boolean().default(true),
    examPaperId: z.string().uuid().optional().nullable(),
    translations: z.object({
      en: z
        .object({
          questionText: z.string().trim().optional().default(''),
          explanation: z.string().trim().optional().nullable(),
          imageUrl: z.string().trim().optional().nullable(),
        })
        .optional(),
      gu: z
        .object({
          questionText: z.string().trim().optional().default(''),
          explanation: z.string().trim().optional().nullable(),
          imageUrl: z.string().trim().optional().nullable(),
        })
        .optional(),
    }),
    options: z
      .array(questionOptionInputSchema)
      .length(4, 'Exactly 4 options are required')
      .refine(
        (options) => options.filter((o) => o.isCorrect).length === 1,
        'Exactly one option must be marked as correct'
      ),
  })
  .superRefine((data, ctx) => {
    const hasEn = Boolean(
      data.translations.en?.questionText?.trim() || data.translations.en?.imageUrl?.trim()
    );
    const hasGu = Boolean(
      data.translations.gu?.questionText?.trim() || data.translations.gu?.imageUrl?.trim()
    );

    if (!hasEn && !hasGu) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Please provide the question in at least one language (English or Gujarati).',
        path: ['translations'],
      });
      return;
    }

    if (hasEn) {
      data.options.forEach((opt, idx) => {
        if (!opt.translations.en?.trim() && !opt.imageUrlEn?.trim() && !opt.imageUrl?.trim()) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            message: `English text or image for option ${['A', 'B', 'C', 'D'][idx]} is required.`,
            path: ['options', idx, 'translations', 'en'],
          });
        }
      });
    }

    if (hasGu) {
      data.options.forEach((opt, idx) => {
        if (!opt.translations.gu?.trim() && !opt.imageUrlGu?.trim() && !opt.imageUrl?.trim()) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            message: `Gujarati text or image for option ${['A', 'B', 'C', 'D'][idx]} is required.`,
            path: ['options', idx, 'translations', 'gu'],
          });
        }
      });
    }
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

// Notices
export const createNoticeSchema = z.object({
  title: z.string().trim().min(1, 'Title is required').max(200),
  content: z.string().trim().min(1, 'Content is required').max(5000),
  isActive: z.boolean().default(true),
  isPinned: z.boolean().default(false),
  notifyUsers: z.boolean().optional().default(true),
});

export type CreateNoticeInput = z.infer<typeof createNoticeSchema>;

export const updateNoticeSchema = createNoticeSchema.partial();
export type UpdateNoticeInput = z.infer<typeof updateNoticeSchema>;

// Feedback Reports (Bug Reports & Improvements)
export const feedbackReportTypeSchema = z.enum(['BUG', 'IMPROVEMENT']);
export const feedbackReportStatusSchema = z.enum([
  'NOT_REVIEWED',
  'IN_PROGRESS',
  'CONSIDERED_FOR_FUTURE',
  'REJECTED',
]);

export const createFeedbackReportSchema = z.object({
  type: feedbackReportTypeSchema,
  title: z.string().trim().min(1, 'Title is required').max(200),
  description: z.string().trim().min(1, 'Description is required').max(5000),
});

export type CreateFeedbackReportInput = z.infer<typeof createFeedbackReportSchema>;

export const updateFeedbackReportSchema = z.object({
  status: feedbackReportStatusSchema.optional(),
  adminResponse: z.string().trim().max(5000).nullable().optional(),
});

export type UpdateFeedbackReportInput = z.infer<typeof updateFeedbackReportSchema>;
