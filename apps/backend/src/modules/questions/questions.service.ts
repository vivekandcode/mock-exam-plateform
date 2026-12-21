import { Op } from 'sequelize';
import type { PaginatedResponse, QuestionDto } from '@mock-exam/shared-types';
import type { CreateQuestionInput, UpdateQuestionInput } from '@mock-exam/validations';
import {
  ExamPaper,
  ExamPaperQuestion,
  Question,
  QuestionOption,
  QuestionOptionTranslation,
  QuestionTranslation,
  sequelize,
} from '../../database/sequelize.js';
import { HttpError } from '../../utils/httpError.js';

export const QUESTION_INCLUDE = [
  {
    model: QuestionTranslation,
    as: 'translations',
  },
  {
    model: QuestionOption,
    as: 'options',
    include: [
      {
        model: QuestionOptionTranslation,
        as: 'translations',
      },
    ],
  },
];

export function mapQuestion(question: Question): QuestionDto {
  const options = (question.options ?? [])
    .slice()
    .sort((a, b) => a.displayOrder - b.displayOrder)
    .map((option) => ({
      id: option.id,
      displayOrder: option.displayOrder,
      isCorrect: option.isCorrect,
      imageUrl: option.imageUrl,
      translations: (option.translations ?? []).map((t) => ({
        languageCode: t.languageCode,
        optionText: t.optionText,
        imageUrl: t.imageUrl,
      })),
    }));

  return {
    id: question.id,
    subject: question.subject,
    topic: question.topic,
    difficulty: question.difficulty,
    defaultMarks: Number(question.defaultMarks),
    negativeMarks: Number(question.negativeMarks),
    imageUrl: question.imageUrl,
    isActive: question.isActive,
    translations: (question.translations ?? []).map((t) => ({
      languageCode: t.languageCode,
      questionText: t.questionText,
      explanation: t.explanation,
      imageUrl: t.imageUrl,
    })),
    options,
    createdAt: question.createdAt?.toISOString(),
    updatedAt: question.updatedAt?.toISOString(),
  };
}

export class QuestionsService {
  public async listQuestions(filters: {
    search?: string;
    subject?: string;
    topic?: string;
    difficulty?: string;
    excludeExamId?: string;
    page?: number;
    limit?: number;
  }): Promise<PaginatedResponse<QuestionDto>> {
    const page = Math.max(1, Math.floor(Number(filters.page) || 1));
    const limit = Math.min(100, Math.max(1, Math.floor(Number(filters.limit) || 10)));
    const offset = (page - 1) * limit;

    const whereClause: Record<string, unknown> = {};

    if (filters.subject) {
      whereClause.subject = filters.subject;
    }
    if (filters.topic) {
      whereClause.topic = filters.topic;
    }
    if (filters.difficulty && ['EASY', 'MEDIUM', 'HARD'].includes(filters.difficulty)) {
      whereClause.difficulty = filters.difficulty;
    }

    if (filters.excludeExamId) {
      const assigned = await ExamPaperQuestion.findAll({
        where: { examPaperId: filters.excludeExamId },
        attributes: ['questionId'],
      });
      if (assigned.length > 0) {
        whereClause.id = { [Op.notIn]: assigned.map((a) => a.questionId) };
      }
    }

    // When searching across translated text, fetch matching IDs then paginate
    if (filters.search?.trim()) {
      const q = filters.search.trim().toLowerCase();
      const matchingTranslations = await QuestionTranslation.findAll({
        where: {
          questionText: { [Op.iLike]: `%${q}%` },
        },
        attributes: ['questionId'],
      });
      const matchedIds = new Set(matchingTranslations.map((t) => t.questionId));

      whereClause[Op.or as unknown as string] = [
        { subject: { [Op.iLike]: `%${q}%` } },
        { topic: { [Op.iLike]: `%${q}%` } },
        ...(matchedIds.size > 0 ? [{ id: { [Op.in]: Array.from(matchedIds) } }] : []),
      ];
    }

    const { count: total, rows: questions } = await Question.findAndCountAll({
      where: whereClause,
      include: QUESTION_INCLUDE,
      order: [['created_at', 'DESC']],
      distinct: true,
      limit,
      offset,
    });

    const totalPages = Math.max(1, Math.ceil(total / limit));

    return {
      items: questions.map(mapQuestion),
      pagination: { page, limit, total, totalPages },
    };
  }

  public async getQuestionById(id: string): Promise<QuestionDto> {
    const question = await Question.findByPk(id, {
      include: QUESTION_INCLUDE,
    });
    if (!question) {
      throw new HttpError(404, 'Question not found');
    }
    return mapQuestion(question);
  }

  public async createQuestion(input: CreateQuestionInput, userId: string): Promise<QuestionDto> {
    if (!sequelize) {
      throw new HttpError(500, 'Database connection is not configured');
    }

    const createdId = await sequelize.transaction(async (transaction) => {
      const question = await Question.create(
        {
          subject: input.subject || null,
          topic: input.topic || null,
          difficulty: input.difficulty,
          defaultMarks: String(input.defaultMarks),
          negativeMarks: String(input.negativeMarks),
          imageUrl: input.imageUrl || null,
          isActive: input.isActive,
          createdBy: userId,
          updatedBy: userId,
        },
        { transaction }
      );

      await QuestionTranslation.bulkCreate(
        [
          {
            questionId: question.id,
            languageCode: 'en',
            questionText: input.translations.en.questionText,
            explanation: input.translations.en.explanation || null,
          },
          {
            questionId: question.id,
            languageCode: 'gu',
            questionText: input.translations.gu.questionText,
            explanation: input.translations.gu.explanation || null,
          },
        ],
        { transaction }
      );

      for (let i = 0; i < input.options.length; i++) {
        const optionInput = input.options[i]!;
        const option = await QuestionOption.create(
          {
            questionId: question.id,
            displayOrder: i + 1,
            isCorrect: optionInput.isCorrect,
            imageUrl: optionInput.imageUrl || null,
          },
          { transaction }
        );

        await QuestionOptionTranslation.bulkCreate(
          [
            {
              optionId: option.id,
              languageCode: 'en',
              optionText: optionInput.translations.en,
            },
            {
              optionId: option.id,
              languageCode: 'gu',
              optionText: optionInput.translations.gu,
            },
          ],
          { transaction }
        );
      }

      if (input.examPaperId) {
        const exam = await ExamPaper.findByPk(input.examPaperId, { transaction });
        if (!exam) {
          throw new HttpError(404, 'Exam paper not found');
        }
        const maxOrder = (await ExamPaperQuestion.max('displayOrder', {
          where: { examPaperId: exam.id },
          transaction,
        })) as number | null;

        await ExamPaperQuestion.create(
          {
            examPaperId: exam.id,
            questionId: question.id,
            displayOrder: (maxOrder ?? 0) + 1,
          },
          { transaction }
        );
      }

      return question.id;
    });

    return this.getQuestionById(createdId);
  }

  public async updateQuestion(
    id: string,
    input: UpdateQuestionInput,
    userId: string
  ): Promise<QuestionDto> {
    if (!sequelize) {
      throw new HttpError(500, 'Database connection is not configured');
    }

    await sequelize.transaction(async (transaction) => {
      const question = await Question.findByPk(id, { transaction });
      if (!question) {
        throw new HttpError(404, 'Question not found');
      }

      await question.update(
        {
          subject: input.subject || null,
          topic: input.topic || null,
          difficulty: input.difficulty,
          defaultMarks: String(input.defaultMarks),
          negativeMarks: String(input.negativeMarks),
          imageUrl: input.imageUrl || null,
          isActive: input.isActive,
          updatedBy: userId,
        },
        { transaction }
      );

      for (const lang of ['en', 'gu'] as const) {
        const existing = await QuestionTranslation.findOne({
          where: { questionId: question.id, languageCode: lang },
          transaction,
        });
        if (existing) {
          await existing.update(
            {
              questionText: input.translations[lang].questionText,
              explanation: input.translations[lang].explanation || null,
            },
            { transaction }
          );
        } else {
          await QuestionTranslation.create(
            {
              questionId: question.id,
              languageCode: lang,
              questionText: input.translations[lang].questionText,
              explanation: input.translations[lang].explanation || null,
            },
            { transaction }
          );
        }
      }

      // Replace options cleanly inside transaction
      const existingOptions = await QuestionOption.findAll({
        where: { questionId: question.id },
        transaction,
      });
      if (existingOptions.length > 0) {
        await QuestionOption.destroy({
          where: { id: { [Op.in]: existingOptions.map((o) => o.id) } },
          transaction,
        });
      }

      for (let i = 0; i < input.options.length; i++) {
        const optionInput = input.options[i]!;
        const option = await QuestionOption.create(
          {
            questionId: question.id,
            displayOrder: i + 1,
            isCorrect: optionInput.isCorrect,
            imageUrl: optionInput.imageUrl || null,
          },
          { transaction }
        );

        await QuestionOptionTranslation.bulkCreate(
          [
            {
              optionId: option.id,
              languageCode: 'en',
              optionText: optionInput.translations.en,
            },
            {
              optionId: option.id,
              languageCode: 'gu',
              optionText: optionInput.translations.gu,
            },
          ],
          { transaction }
        );
      }
    });

    return this.getQuestionById(id);
  }

  public async deleteQuestion(id: string): Promise<void> {
    const question = await Question.findByPk(id);
    if (!question) {
      throw new HttpError(404, 'Question not found');
    }
    await question.destroy();
  }
}

export const questionsService = new QuestionsService();
