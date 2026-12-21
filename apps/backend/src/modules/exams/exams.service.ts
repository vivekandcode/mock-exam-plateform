import type {
  ExamPaperDto,
  ExamPaperQuestionDto,
  PaginatedResponse,
} from '@mock-exam/shared-types';
import type {
  AssignQuestionsInput,
  CreateExamPaperInput,
  UpdateExamPaperInput,
} from '@mock-exam/validations';
import {
  ExamPaper,
  ExamPaperQuestion,
  ExamPaperTranslation,
  Question,
  sequelize,
} from '../../database/sequelize.js';
import { HttpError } from '../../utils/httpError.js';
import { QUESTION_INCLUDE, mapQuestion } from '../questions/questions.service.js';

function mapExamPaper(exam: ExamPaper, questionCount?: number): ExamPaperDto {
  return {
    id: exam.id,
    slug: exam.slug,
    durationMinutes: exam.durationMinutes,
    totalMarks: Number(exam.totalMarks),
    passingMarks: Number(exam.passingMarks),
    negativeMarking: exam.negativeMarking,
    status: exam.status,
    publishedAt: exam.publishedAt ? exam.publishedAt.toISOString() : null,
    translations: (exam.translations ?? []).map((t) => ({
      languageCode: t.languageCode,
      title: t.title,
      description: t.description,
      instructions: t.instructions,
    })),
    questionCount,
    createdAt: exam.createdAt?.toISOString(),
    updatedAt: exam.updatedAt?.toISOString(),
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
    page?: number;
    limit?: number;
  }): Promise<PaginatedResponse<ExamPaperDto>> {
    const { page, limit, offset } = normalizePagination(filters.page, filters.limit);

    const whereClause: Record<string, unknown> = {};
    if (filters.status && ['DRAFT', 'PUBLISHED', 'ARCHIVED'].includes(filters.status)) {
      whereClause.status = filters.status;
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

  public async getExamById(id: string): Promise<ExamPaperDto> {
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

    const questionCount = await ExamPaperQuestion.count({
      where: { examPaperId: exam.id },
    });

    return mapExamPaper(exam, questionCount);
  }

  public async listExamQuestions(
    examPaperId: string,
    pageInput?: number,
    limitInput?: number
  ): Promise<PaginatedResponse<ExamPaperQuestionDto>> {
    const exam = await ExamPaper.findByPk(examPaperId, { attributes: ['id'] });
    if (!exam) {
      throw new HttpError(404, 'Exam paper not found');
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
          marks: link.marks !== null ? Number(link.marks) : null,
          negativeMarks: link.negativeMarks !== null ? Number(link.negativeMarks) : null,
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

  public async createExam(input: CreateExamPaperInput, userId: string): Promise<ExamPaperDto> {
    if (!sequelize) {
      throw new HttpError(500, 'Database connection is not configured');
    }

    const existingSlug = await ExamPaper.findOne({ where: { slug: input.slug }, paranoid: false });
    if (existingSlug) {
      throw new HttpError(409, 'An exam paper with this slug already exists');
    }

    const createdId = await sequelize.transaction(async (transaction) => {
      const exam = await ExamPaper.create(
        {
          slug: input.slug,
          durationMinutes: input.durationMinutes,
          totalMarks: String(input.totalMarks),
          passingMarks: String(input.passingMarks),
          negativeMarking: input.negativeMarking,
          status: input.status,
          publishedAt: input.status === 'PUBLISHED' ? new Date() : null,
          createdBy: userId,
          updatedBy: userId,
        },
        { transaction }
      );

      await ExamPaperTranslation.bulkCreate(
        [
          {
            examPaperId: exam.id,
            languageCode: 'en',
            title: input.translations.en.title,
            description: input.translations.en.description || null,
            instructions: input.translations.en.instructions || null,
          },
          {
            examPaperId: exam.id,
            languageCode: 'gu',
            title: input.translations.gu.title,
            description: input.translations.gu.description || null,
            instructions: input.translations.gu.instructions || null,
          },
        ],
        { transaction }
      );

      return exam.id;
    });

    return this.getExamById(createdId);
  }

  public async updateExam(
    id: string,
    input: UpdateExamPaperInput,
    userId: string
  ): Promise<ExamPaperDto> {
    if (!sequelize) {
      throw new HttpError(500, 'Database connection is not configured');
    }

    await sequelize.transaction(async (transaction) => {
      const exam = await ExamPaper.findByPk(id, { transaction });
      if (!exam) {
        throw new HttpError(404, 'Exam paper not found');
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

      const nextStatus = input.status ?? exam.status;
      const publishedAt =
        nextStatus === 'PUBLISHED' ? exam.publishedAt ?? new Date() : exam.publishedAt;

      await exam.update(
        {
          slug: input.slug ?? exam.slug,
          durationMinutes: input.durationMinutes ?? exam.durationMinutes,
          totalMarks: input.totalMarks !== undefined ? String(input.totalMarks) : exam.totalMarks,
          passingMarks:
            input.passingMarks !== undefined ? String(input.passingMarks) : exam.passingMarks,
          negativeMarking: input.negativeMarking ?? exam.negativeMarking,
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
          if (existing) {
            await existing.update(
              {
                title: data.title,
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
                title: data.title,
                description: data.description || null,
                instructions: data.instructions || null,
              },
              { transaction }
            );
          }
        }
      }
    });

    return this.getExamById(id);
  }

  public async deleteExam(id: string): Promise<void> {
    const exam = await ExamPaper.findByPk(id);
    if (!exam) {
      throw new HttpError(404, 'Exam paper not found');
    }
    await exam.destroy();
  }

  public async assignQuestions(
    examPaperId: string,
    input: AssignQuestionsInput
  ): Promise<ExamPaperDto> {
    if (!sequelize) {
      throw new HttpError(500, 'Database connection is not configured');
    }

    await sequelize.transaction(async (transaction) => {
      const exam = await ExamPaper.findByPk(examPaperId, { transaction });
      if (!exam) {
        throw new HttpError(404, 'Exam paper not found');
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
            marks: item.marks !== undefined && item.marks !== null ? String(item.marks) : null,
            negativeMarks:
              item.negativeMarks !== undefined && item.negativeMarks !== null
                ? String(item.negativeMarks)
                : null,
          },
          { transaction }
        );
        existingQuestionIds.add(item.questionId);
      }
    });

    return this.getExamById(examPaperId);
  }

  public async removeQuestion(examPaperId: string, questionId: string): Promise<ExamPaperDto> {
    const deleted = await ExamPaperQuestion.destroy({
      where: { examPaperId, questionId },
    });
    if (!deleted) {
      throw new HttpError(404, 'Question is not assigned to this exam paper');
    }
    return this.getExamById(examPaperId);
  }
}

export const examsService = new ExamsService();
