import { Op } from 'sequelize';
import type {
  AvailableExamDto,
  ExamAttemptSessionDto,
  ExamResultDto,
  ExamResultQuestionReviewDto,
  MyAttemptHistoryDto,
  PaginatedResponse,
} from '@mock-exam/shared-types';
import type { SaveAttemptAnswerInput } from '@mock-exam/validations';
import {
  ExamAttempt,
  ExamAttemptAnswer,
  ExamPaper,
  ExamPaperQuestion,
  ExamPaperTranslation,
  ExamResult,
  Question,
  QuestionOption,
  QuestionOptionTranslation,
  QuestionTranslation,
  sequelize,
} from '../../database/sequelize.js';
import { HttpError } from '../../utils/httpError.js';
import { notificationsService } from '../notifications/notifications.service.js';

function normalizePagination(page?: number, limit?: number) {
  const safePage = Math.max(1, Math.floor(Number(page) || 1));
  const safeLimit = Math.min(100, Math.max(1, Math.floor(Number(limit) || 10)));
  return {
    page: safePage,
    limit: safeLimit,
    offset: (safePage - 1) * safeLimit,
  };
}

const QUESTION_FOR_EXAM_INCLUDE = [
  {
    model: QuestionTranslation,
    as: 'translations',
    attributes: ['languageCode', 'questionText', 'imageUrl'],
  },
  {
    model: QuestionOption,
    as: 'options',
    attributes: ['id', 'displayOrder', 'isCorrect'],
    include: [
      {
        model: QuestionOptionTranslation,
        as: 'translations',
        attributes: ['languageCode', 'optionText', 'imageUrl'],
      },
    ],
  },
];

export class AttemptsService {
  /**
   * Evaluates and finalizes an attempt inside a transaction.
   * Idempotent: if already finalized and result exists, returns the existing result.
   */
  public async finalizeAttempt(
    attemptId: string,
    forcedStatus?: 'SUBMITTED' | 'EXPIRED'
  ): Promise<ExamResultDto> {
    if (!sequelize) {
      throw new HttpError(500, 'Database connection is not configured');
    }

    let justEvaluated = false;

    await sequelize.transaction(async (transaction) => {
      const attempt = await ExamAttempt.findByPk(attemptId, {
        transaction,
        lock: transaction.LOCK.UPDATE,
      });
      if (!attempt) {
        throw new HttpError(404, 'Exam attempt not found');
      }

      const existingResult = await ExamResult.findOne({
        where: { attemptId: attempt.id },
        transaction,
      });

      if (attempt.status !== 'IN_PROGRESS' && existingResult) {
        return;
      }

      const examPaper = await ExamPaper.findByPk(attempt.examPaperId, {
        transaction,
        paranoid: false,
      });
      if (!examPaper) {
        throw new HttpError(404, 'Exam paper not found');
      }

      const now = new Date();
      const isExpired = now.getTime() >= new Date(attempt.expiresAt).getTime();
      const finalStatus = forcedStatus ?? (isExpired ? 'EXPIRED' : 'SUBMITTED');

      const links = await ExamPaperQuestion.findAll({
        where: { examPaperId: examPaper.id },
        order: [['display_order', 'ASC']],
        transaction,
      });

      const questionIds = links.map((l) => l.questionId);
      const questions = questionIds.length
        ? await Question.findAll({
            where: { id: questionIds },
            include: [
              {
                model: QuestionOption,
                as: 'options',
                attributes: ['id', 'isCorrect'],
              },
            ],
            transaction,
            paranoid: false,
          })
        : [];

      const questionMap = new Map(questions.map((q) => [q.id, q]));
      const answers = await ExamAttemptAnswer.findAll({
        where: { attemptId: attempt.id },
        transaction,
      });
      const answerMap = new Map(answers.map((a) => [a.questionId, a]));

      let attemptedCount = 0;
      let correctCount = 0;
      let wrongCount = 0;
      let marksObtained = 0;
      let computedTotalMarks = 0;

      const marksPerQuestion = Number(examPaper.marksPerQuestion);
      const negativeMarksPerQuestion = examPaper.negativeMarking
        ? Number(examPaper.negativeMarks)
        : 0;

      for (const link of links) {
        const question = questionMap.get(link.questionId);
        if (!question) continue;

        computedTotalMarks += marksPerQuestion;

        const answer = answerMap.get(link.questionId);
        if (!answer || !answer.selectedOptionId) {
          continue;
        }

        attemptedCount++;
        const selectedOpt = (question.options ?? []).find(
          (o) => o.id === answer.selectedOptionId
        );

        if (selectedOpt?.isCorrect) {
          correctCount++;
          marksObtained += marksPerQuestion;
        } else {
          wrongCount++;
          if (examPaper.negativeMarking) {
            marksObtained -= negativeMarksPerQuestion;
          }
        }
      }

      const totalQuestions = links.length;
      const unansweredCount = Math.max(0, totalQuestions - attemptedCount);
      const totalMarks =
        Number(examPaper.totalMarks) > 0 ? Number(examPaper.totalMarks) : computedTotalMarks;
      const safeMarksObtained = Math.round(marksObtained * 100) / 100;
      const percentage =
        totalMarks > 0
          ? Math.max(0, Math.min(100, Math.round((safeMarksObtained / totalMarks) * 10000) / 100))
          : 0;
      const isPassed = safeMarksObtained >= Number(examPaper.passingMarks);

      await attempt.update(
        {
          status: finalStatus,
          submittedAt: attempt.submittedAt ?? now,
        },
        { transaction }
      );

      if (!existingResult) {
        await ExamResult.create(
          {
            attemptId: attempt.id,
            userId: attempt.userId,
            examPaperId: attempt.examPaperId,
            totalQuestions,
            attemptedCount,
            correctCount,
            wrongCount,
            unansweredCount,
            marksObtained: safeMarksObtained.toFixed(2),
            totalMarks: totalMarks.toFixed(2),
            percentage: percentage.toFixed(2),
            isPassed,
            evaluatedAt: now,
          },
          { transaction }
        );
        justEvaluated = true;
      }
    });

    const result = await this.getResultByAttemptId(attemptId);

    if (justEvaluated) {
      const attemptRecord = await ExamAttempt.findByPk(attemptId, {
        attributes: ['id', 'userId'],
      });
      if (attemptRecord) {
        const examTitle =
          result.examPaper.translations.find((tr) => tr.languageCode === 'en')?.title ??
          result.examPaper.translations[0]?.title ??
          result.examPaper.slug;
        await notificationsService.notifyUser({
          userId: attemptRecord.userId,
          type: 'EXAM_COMPLETED',
          title: `Exam Completed: ${examTitle}`,
          message: `You scored ${result.marksObtained}/${result.totalMarks} (${result.percentage}%). Click to view your result.`,
          link: `/my-exams/attempts/${attemptRecord.id}/result`,
        });
      }
    }

    return result;
  }

  private async getResultByAttemptId(attemptId: string): Promise<ExamResultDto> {
    const attempt = await ExamAttempt.findByPk(attemptId, {
      include: [
        {
          model: ExamResult,
          as: 'result',
        },
        {
          model: ExamPaper,
          as: 'examPaper',
          paranoid: false,
          include: [{ model: ExamPaperTranslation, as: 'translations' }],
        },
      ],
    });

    if (!attempt || !attempt.result || !attempt.examPaper) {
      throw new HttpError(404, 'Exam result not found');
    }

    const r = attempt.result;
    return {
      id: r.id,
      attemptId: r.attemptId,
      examPaperId: r.examPaperId,
      attemptStatus: attempt.status,
      startedAt: attempt.startedAt.toISOString(),
      submittedAt: attempt.submittedAt ? attempt.submittedAt.toISOString() : null,
      totalQuestions: r.totalQuestions,
      attemptedCount: r.attemptedCount,
      correctCount: r.correctCount,
      wrongCount: r.wrongCount,
      unansweredCount: r.unansweredCount,
      marksObtained: Number(r.marksObtained),
      totalMarks: Number(r.totalMarks),
      percentage: Number(r.percentage),
      isPassed: r.isPassed,
      evaluatedAt: r.evaluatedAt.toISOString(),
      examPaper: {
        id: attempt.examPaper.id,
        slug: attempt.examPaper.slug,
        translations: (attempt.examPaper.translations ?? []).map((t) => ({
          languageCode: t.languageCode,
          title: t.title,
          description: t.description,
          instructions: t.instructions,
        })),
      },
    };
  }

  public async listAvailableExams(
    userId: string,
    filters: {
      search?: string;
      publishedFrom?: string;
      publishedTo?: string;
      page?: number;
      limit?: number;
    }
  ): Promise<PaginatedResponse<AvailableExamDto>> {
    const { page, limit, offset } = normalizePagination(filters.page, filters.limit);

    const publishedAtFilter: Record<symbol, Date> = {};
    if (filters.publishedFrom) {
      const fromDate = new Date(`${filters.publishedFrom}T00:00:00.000Z`);
      if (!Number.isNaN(fromDate.getTime())) {
        publishedAtFilter[Op.gte] = fromDate;
      }
    }
    if (filters.publishedTo) {
      const toDate = new Date(`${filters.publishedTo}T23:59:59.999Z`);
      if (!Number.isNaN(toDate.getTime())) {
        publishedAtFilter[Op.lte] = toDate;
      }
    }
    const hasPublishedFilter =
      Reflect.ownKeys(publishedAtFilter).length > 0;

    const exams = await ExamPaper.findAll({
      where: {
        [Op.or]: [
          { status: 'PUBLISHED' },
          { status: 'SELF_PUBLISHED', createdBy: userId },
        ],
        ...(hasPublishedFilter ? { publishedAt: publishedAtFilter } : {}),
      },
      include: [{ model: ExamPaperTranslation, as: 'translations' }],
      order: [['published_at', 'DESC'], ['created_at', 'DESC']],
    });

    const examIds = exams.map((e) => e.id);
    const countsMap = new Map<string, number>();

    if (examIds.length > 0) {
      const links = await ExamPaperQuestion.findAll({
        where: { examPaperId: examIds },
        attributes: ['examPaperId'],
      });
      for (const link of links) {
        countsMap.set(link.examPaperId, (countsMap.get(link.examPaperId) ?? 0) + 1);
      }
    }

    const ongoingAttempts = await ExamAttempt.findAll({
      where: { userId, status: 'IN_PROGRESS' },
      order: [['started_at', 'DESC']],
    });

    const now = Date.now();
    const activeAttemptByExam = new Map<string, ExamAttempt>();

    for (const attempt of ongoingAttempts) {
      if (now >= new Date(attempt.expiresAt).getTime()) {
        await this.finalizeAttempt(attempt.id, 'EXPIRED');
        continue;
      }
      if (!activeAttemptByExam.has(attempt.examPaperId)) {
        activeAttemptByExam.set(attempt.examPaperId, attempt);
      }
    }

    let mapped: AvailableExamDto[] = exams.map((exam) => {
      const ongoing = activeAttemptByExam.get(exam.id);
      return {
        id: exam.id,
        slug: exam.slug,
        durationMinutes: exam.durationMinutes,
        totalMarks: Number(exam.totalMarks),
        passingMarks: Number(exam.passingMarks),
        marksPerQuestion: Number(exam.marksPerQuestion),
        negativeMarking: exam.negativeMarking,
        negativeMarks: Number(exam.negativeMarks),
        translations: (exam.translations ?? []).map((t) => ({
          languageCode: t.languageCode,
          title: t.title,
          description: t.description,
          instructions: t.instructions,
        })),
        questionCount: countsMap.get(exam.id) ?? 0,
        ongoingAttempt: ongoing
          ? {
              id: ongoing.id,
              startedAt: ongoing.startedAt.toISOString(),
              expiresAt: ongoing.expiresAt.toISOString(),
              status: ongoing.status,
            }
          : null,
      };
    });

    if (filters.search?.trim()) {
      const q = filters.search.trim().toLowerCase();
      mapped = mapped.filter(
        (exam) =>
          exam.slug.toLowerCase().includes(q) ||
          exam.translations.some(
            (t) => t.title.toLowerCase().includes(q) || t.description?.toLowerCase().includes(q)
          )
      );
    }

    const total = mapped.length;
    const totalPages = Math.max(1, Math.ceil(total / limit));
    return {
      items: mapped.slice(offset, offset + limit),
      pagination: { page, limit, total, totalPages },
    };
  }

  public async getExamRules(examPaperId: string, userId: string): Promise<AvailableExamDto> {
    const exam = await ExamPaper.findOne({
      where: {
        id: examPaperId,
        [Op.or]: [
          { status: 'PUBLISHED' },
          { status: 'SELF_PUBLISHED', createdBy: userId },
        ],
      },
      include: [{ model: ExamPaperTranslation, as: 'translations' }],
    });

    if (!exam) {
      throw new HttpError(404, 'Published exam paper not found');
    }

    const questionCount = await ExamPaperQuestion.count({ where: { examPaperId: exam.id } });

    let ongoing = await ExamAttempt.findOne({
      where: { userId, examPaperId: exam.id, status: 'IN_PROGRESS' },
      order: [['started_at', 'DESC']],
    });

    if (ongoing && Date.now() >= new Date(ongoing.expiresAt).getTime()) {
      await this.finalizeAttempt(ongoing.id, 'EXPIRED');
      ongoing = null;
    }

    return {
      id: exam.id,
      slug: exam.slug,
      durationMinutes: exam.durationMinutes,
      totalMarks: Number(exam.totalMarks),
      passingMarks: Number(exam.passingMarks),
      marksPerQuestion: Number(exam.marksPerQuestion),
      negativeMarking: exam.negativeMarking,
      negativeMarks: Number(exam.negativeMarks),
      translations: (exam.translations ?? []).map((t) => ({
        languageCode: t.languageCode,
        title: t.title,
        description: t.description,
        instructions: t.instructions,
      })),
      questionCount,
      ongoingAttempt: ongoing
        ? {
            id: ongoing.id,
            startedAt: ongoing.startedAt.toISOString(),
            expiresAt: ongoing.expiresAt.toISOString(),
            status: ongoing.status,
          }
        : null,
    };
  }

  public async listMyAttempts(
    userId: string,
    pageInput?: number,
    limitInput?: number
  ): Promise<PaginatedResponse<MyAttemptHistoryDto>> {
    const { page, limit, offset } = normalizePagination(pageInput, limitInput);

    const { count: total, rows: attempts } = await ExamAttempt.findAndCountAll({
      where: { userId },
      include: [
        {
          model: ExamPaper,
          as: 'examPaper',
          paranoid: false,
          include: [{ model: ExamPaperTranslation, as: 'translations' }],
        },
        {
          model: ExamResult,
          as: 'result',
        },
      ],
      order: [['started_at', 'DESC']],
      distinct: true,
      limit,
      offset,
    });

    const items: MyAttemptHistoryDto[] = [];
    for (const attempt of attempts) {
      let currentStatus = attempt.status;
      let resultObj = attempt.result
        ? {
            marksObtained: Number(attempt.result.marksObtained),
            totalMarks: Number(attempt.result.totalMarks),
            percentage: Number(attempt.result.percentage),
            isPassed: attempt.result.isPassed,
          }
        : null;

      if (currentStatus === 'IN_PROGRESS' && Date.now() >= new Date(attempt.expiresAt).getTime()) {
        const finalized = await this.finalizeAttempt(attempt.id, 'EXPIRED');
        currentStatus = finalized.attemptStatus;
        resultObj = {
          marksObtained: finalized.marksObtained,
          totalMarks: finalized.totalMarks,
          percentage: finalized.percentage,
          isPassed: finalized.isPassed,
        };
      }

      if (!attempt.examPaper) continue;
      items.push({
        id: attempt.id,
        examPaperId: attempt.examPaperId,
        status: currentStatus,
        startedAt: attempt.startedAt.toISOString(),
        expiresAt: attempt.expiresAt.toISOString(),
        submittedAt: attempt.submittedAt ? attempt.submittedAt.toISOString() : null,
        examPaper: {
          id: attempt.examPaper.id,
          slug: attempt.examPaper.slug,
          translations: (attempt.examPaper.translations ?? []).map((t) => ({
            languageCode: t.languageCode,
            title: t.title,
            description: t.description,
            instructions: t.instructions,
          })),
        },
        result: resultObj,
      });
    }

    const totalPages = Math.max(1, Math.ceil(total / limit));
    return {
      items,
      pagination: { page, limit, total, totalPages },
    };
  }

  public async startOrResumeAttempt(
    examPaperId: string,
    userId: string
  ): Promise<{ attemptId: string; resumed: boolean }> {
    const exam = await ExamPaper.findOne({
      where: {
        id: examPaperId,
        [Op.or]: [
          { status: 'PUBLISHED' },
          { status: 'SELF_PUBLISHED', createdBy: userId },
        ],
      },
    });
    if (!exam) {
      throw new HttpError(404, 'Published exam paper not found');
    }

    const questionCount = await ExamPaperQuestion.count({ where: { examPaperId: exam.id } });
    if (questionCount === 0) {
      throw new HttpError(400, 'This exam paper has no questions assigned yet');
    }

    const existing = await ExamAttempt.findOne({
      where: { userId, examPaperId: exam.id, status: 'IN_PROGRESS' },
      order: [['started_at', 'DESC']],
    });

    if (existing) {
      if (Date.now() < new Date(existing.expiresAt).getTime()) {
        return { attemptId: existing.id, resumed: true };
      }
      await this.finalizeAttempt(existing.id, 'EXPIRED');
    }

    const startedAt = new Date();
    const expiresAt = new Date(startedAt.getTime() + exam.durationMinutes * 60 * 1000);

    const created = await ExamAttempt.create({
      userId,
      examPaperId: exam.id,
      status: 'IN_PROGRESS',
      startedAt,
      expiresAt,
    });

    return { attemptId: created.id, resumed: false };
  }

  public async getAttemptSession(
    attemptId: string,
    userId: string
  ): Promise<ExamAttemptSessionDto> {
    const attempt = await ExamAttempt.findByPk(attemptId, {
      include: [
        {
          model: ExamPaper,
          as: 'examPaper',
          paranoid: false,
          include: [{ model: ExamPaperTranslation, as: 'translations' }],
        },
      ],
    });

    if (!attempt || !attempt.examPaper) {
      throw new HttpError(404, 'Exam attempt not found');
    }

    if (attempt.userId !== userId) {
      throw new HttpError(403, 'Forbidden: you cannot access another user’s attempt');
    }

    const now = new Date();
    if (attempt.status === 'IN_PROGRESS' && now.getTime() >= new Date(attempt.expiresAt).getTime()) {
      await this.finalizeAttempt(attempt.id, 'EXPIRED');
      attempt.status = 'EXPIRED';
      attempt.submittedAt = attempt.submittedAt ?? now;
    }

    const links = await ExamPaperQuestion.findAll({
      where: { examPaperId: attempt.examPaperId },
      order: [['display_order', 'ASC']],
    });

    const questionIds = links.map((l) => l.questionId);
    const questions = questionIds.length
      ? await Question.findAll({
          where: { id: questionIds },
          include: QUESTION_FOR_EXAM_INCLUDE,
          paranoid: false,
        })
      : [];

    const questionMap = new Map(questions.map((q) => [q.id, q]));

    const answers = await ExamAttemptAnswer.findAll({
      where: { attemptId: attempt.id },
    });

    const marksPerQuestion = Number(attempt.examPaper.marksPerQuestion);
    const negativeMarksPerQuestion = attempt.examPaper.negativeMarking
      ? Number(attempt.examPaper.negativeMarks)
      : 0;

    const sessionQuestions = links
      .map((link) => {
        const question = questionMap.get(link.questionId);
        if (!question) return null;

        const options = (question.options ?? [])
          .slice()
          .sort((a, b) => a.displayOrder - b.displayOrder)
          .map((opt) => ({
            id: opt.id,
            displayOrder: opt.displayOrder,
            translations: (opt.translations ?? []).map((t) => ({
              languageCode: t.languageCode,
              optionText: t.optionText,
              imageUrl: t.imageUrl,
            })),
          }));

        return {
          questionId: link.questionId,
          displayOrder: link.displayOrder,
          subject: question.subject,
          topic: question.topic,
          marks: marksPerQuestion,
          negativeMarks: negativeMarksPerQuestion,
          imageUrl: question.imageUrl,
          translations: (question.translations ?? []).map((t) => ({
            languageCode: t.languageCode,
            questionText: t.questionText,
            imageUrl: t.imageUrl,
          })),
          options,
        };
      })
      .filter((q): q is NonNullable<typeof q> => q !== null);

    return {
      id: attempt.id,
      examPaperId: attempt.examPaperId,
      status: attempt.status,
      startedAt: attempt.startedAt.toISOString(),
      expiresAt: attempt.expiresAt.toISOString(),
      submittedAt: attempt.submittedAt ? attempt.submittedAt.toISOString() : null,
      serverNow: now.toISOString(),
      examPaper: {
        id: attempt.examPaper.id,
        slug: attempt.examPaper.slug,
        durationMinutes: attempt.examPaper.durationMinutes,
        totalMarks: Number(attempt.examPaper.totalMarks),
        passingMarks: Number(attempt.examPaper.passingMarks),
        marksPerQuestion: Number(attempt.examPaper.marksPerQuestion),
        negativeMarking: attempt.examPaper.negativeMarking,
        negativeMarks: Number(attempt.examPaper.negativeMarks),
        translations: (attempt.examPaper.translations ?? []).map((t) => ({
          languageCode: t.languageCode,
          title: t.title,
          description: t.description,
          instructions: t.instructions,
        })),
      },
      questions: sessionQuestions,
      answers: answers.map((a) => ({
        questionId: a.questionId,
        selectedOptionId: a.selectedOptionId,
        isMarkedReview: a.isMarkedReview,
        answeredAt: a.answeredAt ? a.answeredAt.toISOString() : null,
      })),
    };
  }

  public async saveAnswer(
    attemptId: string,
    userId: string,
    input: SaveAttemptAnswerInput
  ): Promise<{ saved: true }> {
    const attempt = await ExamAttempt.findByPk(attemptId);
    if (!attempt) {
      throw new HttpError(404, 'Exam attempt not found');
    }

    if (attempt.userId !== userId) {
      throw new HttpError(403, 'Forbidden: you cannot modify another user’s attempt');
    }

    if (attempt.status !== 'IN_PROGRESS') {
      throw new HttpError(409, 'This exam has already been completed and cannot be modified');
    }

    const now = new Date();
    if (now.getTime() >= new Date(attempt.expiresAt).getTime()) {
      await this.finalizeAttempt(attempt.id, 'EXPIRED');
      throw new HttpError(409, 'Exam time has expired. Your exam has been automatically submitted.');
    }

    const link = await ExamPaperQuestion.findOne({
      where: { examPaperId: attempt.examPaperId, questionId: input.questionId },
    });
    if (!link) {
      throw new HttpError(400, 'Question does not belong to this exam paper');
    }

    if (input.selectedOptionId) {
      const option = await QuestionOption.findOne({
        where: { id: input.selectedOptionId, questionId: input.questionId },
      });
      if (!option) {
        throw new HttpError(400, 'Selected option does not belong to this question');
      }
    }

    const existing = await ExamAttemptAnswer.findOne({
      where: { attemptId: attempt.id, questionId: input.questionId },
    });

    if (existing) {
      const updates: {
        selectedOptionId?: string | null;
        isMarkedReview?: boolean;
        answeredAt?: Date | null;
      } = {};
      if (input.selectedOptionId !== undefined) {
        updates.selectedOptionId = input.selectedOptionId;
        updates.answeredAt = input.selectedOptionId ? now : null;
      }
      if (input.isMarkedReview !== undefined) {
        updates.isMarkedReview = input.isMarkedReview;
      }
      await existing.update(updates);
    } else {
      await ExamAttemptAnswer.create({
        attemptId: attempt.id,
        questionId: input.questionId,
        selectedOptionId: input.selectedOptionId ?? null,
        isMarkedReview: input.isMarkedReview ?? false,
        answeredAt: input.selectedOptionId ? now : null,
      });
    }

    return { saved: true };
  }

  public async submitAttempt(attemptId: string, userId: string): Promise<ExamResultDto> {
    const attempt = await ExamAttempt.findByPk(attemptId);
    if (!attempt) {
      throw new HttpError(404, 'Exam attempt not found');
    }
    if (attempt.userId !== userId) {
      throw new HttpError(403, 'Forbidden: you cannot submit another user’s attempt');
    }

    const isExpired = Date.now() >= new Date(attempt.expiresAt).getTime();
    return this.finalizeAttempt(attempt.id, isExpired ? 'EXPIRED' : 'SUBMITTED');
  }

  public async getResult(
    attemptId: string,
    userId: string,
    isAdminOrRoot: boolean
  ): Promise<ExamResultDto> {
    const attempt = await ExamAttempt.findByPk(attemptId);
    if (!attempt) {
      throw new HttpError(404, 'Exam attempt not found');
    }
    if (attempt.userId !== userId && !isAdminOrRoot) {
      throw new HttpError(403, 'Forbidden: you cannot view another user’s result');
    }

    if (attempt.status === 'IN_PROGRESS') {
      if (Date.now() >= new Date(attempt.expiresAt).getTime()) {
        return this.finalizeAttempt(attempt.id, 'EXPIRED');
      }
      throw new HttpError(409, 'Exam attempt is still in progress');
    }

    return this.getResultByAttemptId(attempt.id);
  }

  public async getResultQuestions(
    attemptId: string,
    userId: string,
    isAdminOrRoot: boolean,
    pageInput?: number,
    limitInput?: number
  ): Promise<PaginatedResponse<ExamResultQuestionReviewDto>> {
    const attempt = await ExamAttempt.findByPk(attemptId);
    if (!attempt) {
      throw new HttpError(404, 'Exam attempt not found');
    }
    if (attempt.userId !== userId && !isAdminOrRoot) {
      throw new HttpError(403, 'Forbidden: you cannot view another user’s result');
    }
    if (attempt.status === 'IN_PROGRESS') {
      throw new HttpError(409, 'Exam attempt is still in progress');
    }

    const { page, limit, offset } = normalizePagination(pageInput, limitInput);

    const { count: total, rows: links } = await ExamPaperQuestion.findAndCountAll({
      where: { examPaperId: attempt.examPaperId },
      order: [['display_order', 'ASC']],
      limit,
      offset,
    });

    const questionIds = links.map((l) => l.questionId);
    const questions = questionIds.length
      ? await Question.findAll({
          where: { id: questionIds },
          paranoid: false,
          include: [
            { model: QuestionTranslation, as: 'translations' },
            {
              model: QuestionOption,
              as: 'options',
              include: [{ model: QuestionOptionTranslation, as: 'translations' }],
            },
          ],
        })
      : [];

    const answers = questionIds.length
      ? await ExamAttemptAnswer.findAll({
          where: { attemptId: attempt.id, questionId: questionIds },
        })
      : [];

    const questionMap = new Map(questions.map((q) => [q.id, q]));
    const answerMap = new Map(answers.map((a) => [a.questionId, a]));

    const items: ExamResultQuestionReviewDto[] = [];
    for (const link of links) {
      const question = questionMap.get(link.questionId);
      if (!question) continue;

      const sortedOptions = (question.options ?? [])
        .slice()
        .sort((a, b) => a.displayOrder - b.displayOrder)
        .map((opt) => ({
          id: opt.id,
          displayOrder: opt.displayOrder,
          isCorrect: opt.isCorrect,
          imageUrl: opt.imageUrl,
          translations: (opt.translations ?? []).map((t) => ({
            languageCode: t.languageCode,
            optionText: t.optionText,
            imageUrl: t.imageUrl,
          })),
        }));

      const selectedOptionId = answerMap.get(link.questionId)?.selectedOptionId ?? null;
      const correctOption = sortedOptions.find((o) => o.isCorrect) ?? null;
      const isCorrect =
        selectedOptionId === null
          ? null
          : correctOption !== null && selectedOptionId === correctOption.id;

      items.push({
        questionId: link.questionId,
        displayOrder: link.displayOrder,
        subject: question.subject,
        topic: question.topic,
        selectedOptionId,
        correctOptionId: correctOption?.id ?? null,
        isCorrect,
        translations: (question.translations ?? []).map((t) => ({
          languageCode: t.languageCode,
          questionText: t.questionText,
          explanation: t.explanation,
          imageUrl: t.imageUrl,
        })),
        options: sortedOptions,
      });
    }

    const totalPages = Math.max(1, Math.ceil(total / limit));
    return {
      items,
      pagination: { page, limit, total, totalPages },
    };
  }
}

export const attemptsService = new AttemptsService();
