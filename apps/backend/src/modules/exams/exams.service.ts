import { Op } from 'sequelize';
import type {
  ExamPaperDto,
  ExamPaperQuestionDto,
  PaginatedResponse,
  PermanentDeleteExamResultDto,
} from '@mock-exam/shared-types';
import type {
  AssignQuestionsInput,
  CreateExamPaperInput,
  UpdateExamPaperInput,
} from '@mock-exam/validations';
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
import { deleteCloudinaryImages } from '../../utils/cloudinary.js';
import { QUESTION_INCLUDE, mapQuestion } from '../questions/questions.service.js';
import { notificationsService } from '../notifications/notifications.service.js';

function mapExamPaper(exam: ExamPaper, questionCount?: number): ExamPaperDto {
  return {
    id: exam.id,
    slug: exam.slug,
    durationMinutes: exam.durationMinutes,
    totalMarks: Number(exam.totalMarks),
    passingMarks: Number(exam.passingMarks),
    marksPerQuestion: Number(exam.marksPerQuestion),
    negativeMarking: exam.negativeMarking,
    negativeMarks: Number(exam.negativeMarks),
    status: exam.status,
    publishedAt: exam.publishedAt ? exam.publishedAt.toISOString() : null,
    createdBy: exam.createdBy ?? null,
    translations: (exam.translations ?? []).map((t) => ({
      languageCode: t.languageCode,
      title: t.title,
      description: t.description,
      instructions: t.instructions,
    })),
    questionCount,
    createdAt: exam.createdAt?.toISOString(),
    updatedAt: exam.updatedAt?.toISOString(),
    deletedAt: exam.deletedAt ? exam.deletedAt.toISOString() : null,
  };
}

function normalizePagination(page?: number, limit?: number): { page: number; limit: number; offset: number } {
  const safePage = Math.max(1, Math.floor(Number(page) || 1));
  const safeLimit = Math.min(100, Math.max(1, Math.floor(Number(limit) || 10)));
  return {
    page: safePage,
    limit: safeLimit,
    offset: (safePage - 1) * safeLimit,
  };
}

export class ExamsService {
  public async listExams(filters: {
    search?: string;
    status?: string;
    createdBy?: string;
    page?: number;
    limit?: number;
  }): Promise<PaginatedResponse<ExamPaperDto>> {
    const { page, limit, offset } = normalizePagination(filters.page, filters.limit);

    const whereClause: Record<string, unknown> = {};
    if (
      filters.status &&
      ['DRAFT', 'SELF_PUBLISHED', 'PUBLISHED', 'ARCHIVED'].includes(filters.status)
    ) {
      whereClause.status = filters.status;
    }
    if (filters.createdBy) {
      whereClause.createdBy = filters.createdBy;
    }

    const exams = await ExamPaper.findAll({
      where: whereClause,
      include: [
        {
          model: ExamPaperTranslation,
          as: 'translations',
        },
      ],
      order: [['created_at', 'DESC']],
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

    let mapped = exams.map((exam) => mapExamPaper(exam, countsMap.get(exam.id) ?? 0));

    if (filters.search?.trim()) {
      const q = filters.search.trim().toLowerCase();
      mapped = mapped.filter(
        (exam) =>
          exam.slug.toLowerCase().includes(q) ||
          exam.translations.some(
            (t) =>
              t.title.toLowerCase().includes(q) ||
              t.description?.toLowerCase().includes(q)
          )
      );
    }

    const total = mapped.length;
    const totalPages = Math.max(1, Math.ceil(total / limit));
    const items = mapped.slice(offset, offset + limit);

    return {
      items,
      pagination: { page, limit, total, totalPages },
    };
  }

  public async getExamById(
    id: string,
    access?: { userId: string; canAccessAll: boolean }
  ): Promise<ExamPaperDto> {
    const exam = await ExamPaper.findByPk(id, {
      include: [
        {
          model: ExamPaperTranslation,
          as: 'translations',
        },
      ],
    });
    if (!exam) {
      throw new HttpError(404, 'Exam paper not found');
    }
    if (access && !access.canAccessAll && exam.createdBy !== access.userId) {
      throw new HttpError(403, 'Forbidden: you can only view exams created by yourself');
    }

    const questionCount = await ExamPaperQuestion.count({
      where: { examPaperId: exam.id },
    });

    return mapExamPaper(exam, questionCount);
  }

  public async listExamQuestions(
    examPaperId: string,
    pageInput?: number,
    limitInput?: number,
    access?: { userId: string; canAccessAll: boolean }
  ): Promise<PaginatedResponse<ExamPaperQuestionDto>> {
    const exam = await ExamPaper.findByPk(examPaperId, { attributes: ['id', 'createdBy'] });
    if (!exam) {
      throw new HttpError(404, 'Exam paper not found');
    }
    if (access && !access.canAccessAll && exam.createdBy !== access.userId) {
      throw new HttpError(403, 'Forbidden: you can only view exams created by yourself');
    }

    const { page, limit, offset } = normalizePagination(pageInput, limitInput);

    const { count: total, rows: links } = await ExamPaperQuestion.findAndCountAll({
      where: { examPaperId },
      order: [['display_order', 'ASC']],
      limit,
      offset,
    });

    const questionIds = links.map((l) => l.questionId);
    const questionMap = new Map<string, Question>();

    if (questionIds.length > 0) {
      const questions = await Question.findAll({
        where: { id: questionIds },
        include: QUESTION_INCLUDE,
      });
      for (const q of questions) {
        questionMap.set(q.id, q);
      }
    }

    const items: ExamPaperQuestionDto[] = [];
    for (const link of links) {
      const question = questionMap.get(link.questionId);
      if (question) {
        items.push({
          questionId: link.questionId,
          displayOrder: link.displayOrder,
          question: mapQuestion(question),
        });
      }
    }

    const totalPages = Math.max(1, Math.ceil(total / limit));
    return {
      items,
      pagination: { page, limit, total, totalPages },
    };
  }

  public async createExam(
    input: CreateExamPaperInput,
    userId: string,
    canPublishGlobally = true
  ): Promise<ExamPaperDto> {
    if (!sequelize) {
      throw new HttpError(500, 'Database connection is not configured');
    }

    if (input.status === 'PUBLISHED' && !canPublishGlobally) {
      throw new HttpError(
        403,
        'Forbidden: you can only save your exams as Draft, Self Published, or Archived'
      );
    }

    const existingSlug = await ExamPaper.findOne({ where: { slug: input.slug }, paranoid: false });
    if (existingSlug) {
      throw new HttpError(409, 'An exam paper with this slug already exists');
    }

    const isPublishedState = input.status === 'PUBLISHED' || input.status === 'SELF_PUBLISHED';

    const createdId = await sequelize.transaction(async (transaction) => {
      const exam = await ExamPaper.create(
        {
          slug: input.slug,
          durationMinutes: input.durationMinutes,
          totalMarks: String(input.totalMarks),
          passingMarks: String(input.passingMarks),
          marksPerQuestion: String(input.marksPerQuestion),
          negativeMarking: input.negativeMarking,
          negativeMarks: input.negativeMarking ? String(input.negativeMarks) : '0',
          status: input.status,
          publishedAt: isPublishedState ? new Date() : null,
          createdBy: userId,
          updatedBy: userId,
        },
        { transaction }
      );

      const translationRows = (['en', 'gu'] as const)
        .map((lang) => {
          const data = input.translations[lang];
          if (!data?.title?.trim()) return null;
          return {
            examPaperId: exam.id,
            languageCode: lang,
            title: data.title.trim(),
            description: data.description || null,
            instructions: data.instructions || null,
          };
        })
        .filter((row): row is NonNullable<typeof row> => row !== null);

      await ExamPaperTranslation.bulkCreate(translationRows, { transaction });

      return exam.id;
    });

    const createdExam = await this.getExamById(createdId);
    if (createdExam.status === 'PUBLISHED') {
      const title =
        createdExam.translations.find((tr) => tr.languageCode === 'en')?.title ??
        createdExam.translations[0]?.title ??
        createdExam.slug;
      await notificationsService.notifyAllActiveUsers({
        type: 'EXAM_PUBLISHED',
        title: `New Exam Available: ${title}`,
        message: `A new mock exam paper "${title}" is now published and ready to attempt.`,
        link: '/my-exams/available',
      });
    }
    return createdExam;
  }

  public async updateExam(
    id: string,
    input: UpdateExamPaperInput,
    userId: string,
    canUpdateAll = true
  ): Promise<ExamPaperDto> {
    if (!sequelize) {
      throw new HttpError(500, 'Database connection is not configured');
    }

    let becamePublished = false;

    await sequelize.transaction(async (transaction) => {
      const exam = await ExamPaper.findByPk(id, { transaction });
      if (!exam) {
        throw new HttpError(404, 'Exam paper not found');
      }
      if (!canUpdateAll && exam.createdBy !== userId) {
        throw new HttpError(403, 'Forbidden: you can only edit exams created by yourself');
      }
      if (input.status === 'PUBLISHED' && !canUpdateAll && exam.status !== 'PUBLISHED') {
        throw new HttpError(
          403,
          'Forbidden: you can only save your exams as Draft, Self Published, or Archived'
        );
      }

      if (input.slug && input.slug !== exam.slug) {
        const duplicate = await ExamPaper.findOne({
          where: { slug: input.slug },
          paranoid: false,
          transaction,
        });
        if (duplicate) {
          throw new HttpError(409, 'An exam paper with this slug already exists');
        }
      }

      const previousStatus = exam.status;
      const nextStatus = input.status ?? exam.status;
      becamePublished = previousStatus !== 'PUBLISHED' && nextStatus === 'PUBLISHED';
      const publishedAt =
        nextStatus === 'PUBLISHED' || nextStatus === 'SELF_PUBLISHED'
          ? exam.publishedAt ?? new Date()
          : exam.publishedAt;

      await exam.update(
        {
          slug: input.slug ?? exam.slug,
          durationMinutes: input.durationMinutes ?? exam.durationMinutes,
          totalMarks: input.totalMarks !== undefined ? String(input.totalMarks) : exam.totalMarks,
          passingMarks:
            input.passingMarks !== undefined ? String(input.passingMarks) : exam.passingMarks,
          marksPerQuestion:
            input.marksPerQuestion !== undefined
              ? String(input.marksPerQuestion)
              : exam.marksPerQuestion,
          negativeMarking: input.negativeMarking ?? exam.negativeMarking,
          negativeMarks:
            (input.negativeMarking ?? exam.negativeMarking)
              ? input.negativeMarks !== undefined
                ? String(input.negativeMarks)
                : exam.negativeMarks
              : '0',
          status: nextStatus,
          publishedAt,
          updatedBy: userId,
        },
        { transaction }
      );

      if (input.translations) {
        for (const lang of ['en', 'gu'] as const) {
          const data = input.translations[lang];
          const existing = await ExamPaperTranslation.findOne({
            where: { examPaperId: exam.id, languageCode: lang },
            transaction,
          });
          if (data?.title?.trim()) {
            if (existing) {
              await existing.update(
                {
                  title: data.title.trim(),
                  description: data.description || null,
                  instructions: data.instructions || null,
                },
                { transaction }
              );
            } else {
              await ExamPaperTranslation.create(
                {
                  examPaperId: exam.id,
                  languageCode: lang,
                  title: data.title.trim(),
                  description: data.description || null,
                  instructions: data.instructions || null,
                },
                { transaction }
              );
            }
          } else if (existing) {
            await existing.destroy({ transaction });
          }
        }
      }
    });

    const updatedExam = await this.getExamById(id);
    if (becamePublished) {
      const title =
        updatedExam.translations.find((tr) => tr.languageCode === 'en')?.title ??
        updatedExam.translations[0]?.title ??
        updatedExam.slug;
      await notificationsService.notifyAllActiveUsers({
        type: 'EXAM_PUBLISHED',
        title: `New Exam Available: ${title}`,
        message: `The mock exam paper "${title}" is now published and ready to attempt.`,
        link: '/my-exams/available',
      });
    }
    return updatedExam;
  }

  public async deleteExam(
    id: string,
    access?: { userId: string; canDeleteAll: boolean }
  ): Promise<void> {
    const exam = await ExamPaper.findByPk(id);
    if (!exam) {
      throw new HttpError(404, 'Exam paper not found');
    }
    if (access && !access.canDeleteAll && exam.createdBy !== access.userId) {
      throw new HttpError(403, 'Forbidden: you can only delete exams created by yourself');
    }
    await exam.destroy();
  }

  public async assignQuestions(
    examPaperId: string,
    input: AssignQuestionsInput,
    access?: { userId: string; canUpdateAll: boolean }
  ): Promise<ExamPaperDto> {
    if (!sequelize) {
      throw new HttpError(500, 'Database connection is not configured');
    }

    await sequelize.transaction(async (transaction) => {
      const exam = await ExamPaper.findByPk(examPaperId, { transaction });
      if (!exam) {
        throw new HttpError(404, 'Exam paper not found');
      }
      if (access && !access.canUpdateAll && exam.createdBy !== access.userId) {
        throw new HttpError(403, 'Forbidden: you can only modify exams created by yourself');
      }

      const existingLinks = await ExamPaperQuestion.findAll({
        where: { examPaperId },
        transaction,
      });
      const existingQuestionIds = new Set(existingLinks.map((l) => l.questionId));

      let nextOrder = existingLinks.reduce((max, l) => Math.max(max, l.displayOrder), 0) + 1;

      for (const item of input.questions) {
        if (existingQuestionIds.has(item.questionId)) {
          continue;
        }
        const question = await Question.findByPk(item.questionId, { transaction });
        if (!question) {
          throw new HttpError(404, `Question not found: ${item.questionId}`);
        }

        await ExamPaperQuestion.create(
          {
            examPaperId,
            questionId: item.questionId,
            displayOrder: item.displayOrder ?? nextOrder++,
          },
          { transaction }
        );
        existingQuestionIds.add(item.questionId);
      }
    });

    return this.getExamById(examPaperId);
  }

  public async removeQuestion(
    examPaperId: string,
    questionId: string,
    access?: { userId: string; canUpdateAll: boolean }
  ): Promise<ExamPaperDto> {
    const exam = await ExamPaper.findByPk(examPaperId, { attributes: ['id', 'createdBy'] });
    if (!exam) {
      throw new HttpError(404, 'Exam paper not found');
    }
    if (access && !access.canUpdateAll && exam.createdBy !== access.userId) {
      throw new HttpError(403, 'Forbidden: you can only modify exams created by yourself');
    }
    const deleted = await ExamPaperQuestion.destroy({
      where: { examPaperId, questionId },
    });
    if (!deleted) {
      throw new HttpError(404, 'Question is not assigned to this exam paper');
    }
    return this.getExamById(examPaperId);
  }

  public async listDeletedExams(filters: {
    search?: string;
    page?: number;
    limit?: number;
  }): Promise<PaginatedResponse<ExamPaperDto>> {
    const { page, limit, offset } = normalizePagination(filters.page, filters.limit);

    const exams = await ExamPaper.findAll({
      where: { deletedAt: { [Op.ne]: null } },
      include: [{ model: ExamPaperTranslation, as: 'translations' }],
      order: [['deleted_at', 'DESC']],
      paranoid: false,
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

    let mapped = exams.map((exam) => mapExamPaper(exam, countsMap.get(exam.id) ?? 0));

    if (filters.search?.trim()) {
      const q = filters.search.trim().toLowerCase();
      mapped = mapped.filter(
        (exam) =>
          exam.slug.toLowerCase().includes(q) ||
          exam.translations.some(
            (t) =>
              t.title.toLowerCase().includes(q) || t.description?.toLowerCase().includes(q)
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

  public async permanentDeleteExam(id: string): Promise<PermanentDeleteExamResultDto> {
    if (!sequelize) {
      throw new HttpError(500, 'Database connection is not configured');
    }

    const imageUrlsToDelete: Array<string | null | undefined> = [];
    let deletedQuestionsCount = 0;
    let preservedSharedQuestionsCount = 0;
    let deletedResultsCount = 0;
    let deletedAttemptsCount = 0;

    await sequelize.transaction(async (transaction) => {
      const exam = await ExamPaper.findByPk(id, { paranoid: false, transaction });
      if (!exam) {
        throw new HttpError(404, 'Exam paper not found');
      }
      if (!exam.deletedAt) {
        throw new HttpError(
          400,
          'Only soft-deleted exams can be permanently deleted. Delete the exam first.'
        );
      }

      // 1. Identify questions linked to this exam vs shared with any other exam
      const examLinks = await ExamPaperQuestion.findAll({
        where: { examPaperId: id },
        attributes: ['questionId'],
        transaction,
      });
      const linkedQuestionIds = Array.from(new Set(examLinks.map((l) => l.questionId)));

      let orphanQuestionIds: string[] = [];
      if (linkedQuestionIds.length > 0) {
        const otherExamLinks = await ExamPaperQuestion.findAll({
          where: {
            questionId: { [Op.in]: linkedQuestionIds },
            examPaperId: { [Op.ne]: id },
          },
          attributes: ['questionId'],
          transaction,
        });
        const sharedQuestionIdSet = new Set(otherExamLinks.map((l) => l.questionId));
        orphanQuestionIds = linkedQuestionIds.filter((qId) => !sharedQuestionIdSet.has(qId));
        preservedSharedQuestionsCount = linkedQuestionIds.length - orphanQuestionIds.length;
      }

      // 2. Collect all image URLs from orphan questions & their options/translations
      let orphanOptionIds: string[] = [];
      if (orphanQuestionIds.length > 0) {
        const [orphanQuestions, orphanQTranslations, orphanOptions] = await Promise.all([
          Question.findAll({
            where: { id: { [Op.in]: orphanQuestionIds } },
            attributes: ['id', 'imageUrl'],
            paranoid: false,
            transaction,
          }),
          QuestionTranslation.findAll({
            where: { questionId: { [Op.in]: orphanQuestionIds } },
            attributes: ['imageUrl'],
            transaction,
          }),
          QuestionOption.findAll({
            where: { questionId: { [Op.in]: orphanQuestionIds } },
            attributes: ['id', 'imageUrl'],
            paranoid: false,
            transaction,
          }),
        ]);

        orphanOptionIds = orphanOptions.map((o) => o.id);

        const orphanOptTranslations =
          orphanOptionIds.length > 0
            ? await QuestionOptionTranslation.findAll({
                where: { optionId: { [Op.in]: orphanOptionIds } },
                attributes: ['imageUrl'],
                transaction,
              })
            : [];

        for (const q of orphanQuestions) imageUrlsToDelete.push(q.imageUrl);
        for (const qt of orphanQTranslations) imageUrlsToDelete.push(qt.imageUrl);
        for (const opt of orphanOptions) imageUrlsToDelete.push(opt.imageUrl);
        for (const ot of orphanOptTranslations) imageUrlsToDelete.push(ot.imageUrl);
      }

      // 3. Delete exam attempts, answers, and results for this exam (FK-safe order)
      const attempts = await ExamAttempt.findAll({
        where: { examPaperId: id },
        attributes: ['id'],
        transaction,
      });
      const attemptIds = attempts.map((a) => a.id);

      deletedResultsCount = await ExamResult.destroy({
        where: { examPaperId: id },
        transaction,
      });

      if (attemptIds.length > 0) {
        await ExamAttemptAnswer.destroy({
          where: { attemptId: { [Op.in]: attemptIds } },
          transaction,
        });
      }

      // Clean up any stray answer references to orphan questions/options from other attempts
      if (orphanQuestionIds.length > 0) {
        await ExamAttemptAnswer.destroy({
          where: { questionId: { [Op.in]: orphanQuestionIds } },
          transaction,
        });
      }

      deletedAttemptsCount = await ExamAttempt.destroy({
        where: { examPaperId: id },
        transaction,
      });

      // 4. Delete exam links, translations, and the exam paper itself (hard delete)
      await ExamPaperQuestion.destroy({
        where: { examPaperId: id },
        transaction,
      });

      await ExamPaperTranslation.destroy({
        where: { examPaperId: id },
        transaction,
      });

      await ExamPaper.destroy({
        where: { id },
        force: true,
        transaction,
      });

      // 5. Hard-delete orphan questions and their options/translations (shared questions untouched!)
      if (orphanOptionIds.length > 0) {
        await QuestionOptionTranslation.destroy({
          where: { optionId: { [Op.in]: orphanOptionIds } },
          transaction,
        });
        await QuestionOption.destroy({
          where: { id: { [Op.in]: orphanOptionIds } },
          force: true,
          transaction,
        });
      }

      if (orphanQuestionIds.length > 0) {
        await QuestionTranslation.destroy({
          where: { questionId: { [Op.in]: orphanQuestionIds } },
          transaction,
        });
        deletedQuestionsCount = await Question.destroy({
          where: { id: { [Op.in]: orphanQuestionIds } },
          force: true,
          transaction,
        });
      }
    });

    // 6. Clean up Cloudinary images ONLY after DB transaction commits successfully
    const deletedImagesCount = await deleteCloudinaryImages(imageUrlsToDelete);

    return {
      deletedQuestionsCount,
      preservedSharedQuestionsCount,
      deletedResultsCount,
      deletedAttemptsCount,
      deletedImagesCount,
    };
  }
}

export const examsService = new ExamsService();
