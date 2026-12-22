import * as XLSX from 'xlsx';
import type {
  DifficultyLevel,
  ImportQuestionsResultDto,
  ImportRowErrorDto,
} from '@mock-exam/shared-types';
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
import { isCloudinaryConfigured, resolveImageForStorage } from '../../utils/cloudinary.js';

export const TEMPLATE_HEADERS = [
  'question_en',
  'question_gu',
  'option_a_en',
  'option_a_gu',
  'option_b_en',
  'option_b_gu',
  'option_c_en',
  'option_c_gu',
  'option_d_en',
  'option_d_gu',
  'correct_option',
  'difficulty',
  'subject',
  'topic',
  'explanation_en',
  'explanation_gu',
] as const;

export interface ImportProgressEvent {
  type: 'progress';
  stage: string;
  percent: number;
  current: number;
  total: number;
}

interface ParsedRow {
  questionEn: string;
  questionGu: string;
  options: Array<{ en: string; gu: string; isCorrect: boolean }>;
  difficulty: DifficultyLevel;
  subject: string | null;
  topic: string | null;
  explanationEn: string | null;
  explanationGu: string | null;
}

function cellToString(value: unknown): string {
  if (value === null || value === undefined) return '';
  return String(value).trim();
}

function parseCorrectOptionIndex(raw: string): number | null {
  const normalized = raw.trim().toUpperCase();
  if (normalized === 'A' || normalized === '1') return 0;
  if (normalized === 'B' || normalized === '2') return 1;
  if (normalized === 'C' || normalized === '3') return 2;
  if (normalized === 'D' || normalized === '4') return 3;
  return null;
}

function parseDifficulty(raw: string): DifficultyLevel | null {
  if (!raw) return 'MEDIUM';
  const upper = raw.trim().toUpperCase();
  if (upper === 'EASY' || upper === 'MEDIUM' || upper === 'HARD') {
    return upper;
  }
  return null;
}

export class ImportsService {
  public generateTemplateBuffer(): Buffer {
    const sampleRow: Record<(typeof TEMPLATE_HEADERS)[number], string | number> = {
      question_en: 'What is the capital of Gujarat?',
      question_gu: 'ગુજરાતની રાજધાની કઈ છે?',
      option_a_en: 'Ahmedabad',
      option_a_gu: 'અમદાવાદ',
      option_b_en: 'Gandhinagar',
      option_b_gu: 'ગાંધીનગર',
      option_c_en: 'Surat',
      option_c_gu: 'સુરત',
      option_d_en: 'Vadodara',
      option_d_gu: 'વડોદરા',
      correct_option: 'B',
      difficulty: 'EASY',
      subject: 'General Knowledge',
      topic: 'Gujarat Geography',
      explanation_en: 'Gandhinagar has been the capital of Gujarat since 1970.',
      explanation_gu: 'ગાંધીનગર 1970 થી ગુજરાતની રાજધાની છે.',
    };

    const worksheet = XLSX.utils.json_to_sheet([sampleRow], {
      header: [...TEMPLATE_HEADERS],
    });
    const csv = XLSX.utils.sheet_to_csv(worksheet);

    // Prepend UTF-8 BOM so Gujarati characters open properly in Excel/Sheets
    return Buffer.from(`\uFEFF${csv}`, 'utf8');
  }

  public async importQuestionsFromBuffer(
    buffer: Buffer,
    userId: string,
    examPaperId?: string,
    onProgress?: (event: ImportProgressEvent) => void
  ): Promise<ImportQuestionsResultDto> {
    if (!sequelize) {
      throw new HttpError(500, 'Database connection is not configured');
    }

    onProgress?.({
      type: 'progress',
      stage: 'Parsing CSV file...',
      percent: 5,
      current: 0,
      total: 0,
    });

    const csvText = buffer.toString('utf8').replace(/^\uFEFF/, '');
    const workbook = XLSX.read(csvText, { type: 'string' });
    const firstSheetName = workbook.SheetNames[0];
    if (!firstSheetName) {
      throw new HttpError(400, 'The uploaded CSV file contains no data');
    }

    const worksheet = workbook.Sheets[firstSheetName]!;
    const rawRows = XLSX.utils.sheet_to_json<Record<string, unknown>>(worksheet, {
      defval: '',
    });

    if (rawRows.length === 0) {
      throw new HttpError(400, 'The uploaded CSV file has no data rows');
    }

    const total = rawRows.length;
    onProgress?.({
      type: 'progress',
      stage: `Validating ${total} row(s)...`,
      percent: 15,
      current: 0,
      total,
    });

    const parsedRows: ParsedRow[] = [];
    const errors: ImportRowErrorDto[] = [];

    for (let index = 0; index < rawRows.length; index++) {
      const row = rawRows[index]!;
      const rowNumber = index + 2; // CSV row (1 = header)
      const rowErrors: string[] = [];

      const questionEn = cellToString(row.question_en);
      const questionGu = cellToString(row.question_gu);

      const optionAEn = cellToString(row.option_a_en);
      const optionAGu = cellToString(row.option_a_gu);
      const optionBEn = cellToString(row.option_b_en);
      const optionBGu = cellToString(row.option_b_gu);
      const optionCEn = cellToString(row.option_c_en);
      const optionCGu = cellToString(row.option_c_gu);
      const optionDEn = cellToString(row.option_d_en);
      const optionDGu = cellToString(row.option_d_gu);

      const correctOptionRaw = cellToString(row.correct_option);
      const difficultyRaw = cellToString(row.difficulty);
      const subject = cellToString(row.subject) || null;
      const topic = cellToString(row.topic) || null;
      const explanationEn = cellToString(row.explanation_en) || null;
      const explanationGu = cellToString(row.explanation_gu) || null;

      if (!questionEn && !questionGu) {
        rowErrors.push('At least one of question_en or question_gu is required');
      }
      if (questionEn) {
        if (!optionAEn) rowErrors.push('option_a_en is required when question_en is provided');
        if (!optionBEn) rowErrors.push('option_b_en is required when question_en is provided');
        if (!optionCEn) rowErrors.push('option_c_en is required when question_en is provided');
        if (!optionDEn) rowErrors.push('option_d_en is required when question_en is provided');
      }
      if (questionGu) {
        if (!optionAGu) rowErrors.push('option_a_gu is required when question_gu is provided');
        if (!optionBGu) rowErrors.push('option_b_gu is required when question_gu is provided');
        if (!optionCGu) rowErrors.push('option_c_gu is required when question_gu is provided');
        if (!optionDGu) rowErrors.push('option_d_gu is required when question_gu is provided');
      }

      const correctIndex = parseCorrectOptionIndex(correctOptionRaw);
      if (correctIndex === null) {
        rowErrors.push('correct_option must be A, B, C, or D (or 1-4)');
      }

      const difficulty = parseDifficulty(difficultyRaw);
      if (!difficulty) {
        rowErrors.push('difficulty must be EASY, MEDIUM, or HARD');
      }

      if (rowErrors.length > 0) {
        errors.push({ row: rowNumber, errors: rowErrors });
        continue;
      }

      parsedRows.push({
        questionEn,
        questionGu,
        options: [
          { en: optionAEn, gu: optionAGu, isCorrect: correctIndex === 0 },
          { en: optionBEn, gu: optionBGu, isCorrect: correctIndex === 1 },
          { en: optionCEn, gu: optionCGu, isCorrect: correctIndex === 2 },
          { en: optionDEn, gu: optionDGu, isCorrect: correctIndex === 3 },
        ],
        difficulty: difficulty!,
        subject,
        topic,
        explanationEn,
        explanationGu,
      });
    }

    // All-or-nothing validation: reject if any row has errors
    if (errors.length > 0) {
      return {
        totalRows: total,
        importedCount: 0,
        assignedCount: 0,
        errors,
      };
    }

    let assignedCount = 0;

    await sequelize.transaction(async (transaction) => {
      let nextOrder = 1;
      if (examPaperId) {
        const exam = await ExamPaper.findByPk(examPaperId, { transaction });
        if (!exam) {
          throw new HttpError(404, 'Exam paper not found');
        }
        const maxOrder = (await ExamPaperQuestion.max('displayOrder', {
          where: { examPaperId },
          transaction,
        })) as number | null;
        nextOrder = (maxOrder ?? 0) + 1;
      }

      // 1. Bulk insert questions
      onProgress?.({
        type: 'progress',
        stage: `Saving ${parsedRows.length} question(s)...`,
        percent: 30,
        current: 0,
        total,
      });

      const createdQuestions = await Question.bulkCreate(
        parsedRows.map((parsed) => ({
          subject: parsed.subject,
          topic: parsed.topic,
          difficulty: parsed.difficulty,
          isActive: true,
          createdBy: userId,
          updatedBy: userId,
        })),
        { returning: true, transaction }
      );

      // 2. Bulk insert question translations (EN + GU)
      onProgress?.({
        type: 'progress',
        stage: `Saving bilingual question texts (${parsedRows.length * 2} rows)...`,
        percent: 50,
        current: parsedRows.length,
        total,
      });

      const questionTranslationsPayload = createdQuestions.flatMap((q, idx) => {
        const parsed = parsedRows[idx]!;
        const rows: Array<{
          questionId: string;
          languageCode: 'en' | 'gu';
          questionText: string;
          explanation: string | null;
        }> = [];
        if (parsed.questionEn) {
          rows.push({
            questionId: q.id,
            languageCode: 'en',
            questionText: parsed.questionEn,
            explanation: parsed.explanationEn,
          });
        }
        if (parsed.questionGu) {
          rows.push({
            questionId: q.id,
            languageCode: 'gu',
            questionText: parsed.questionGu,
            explanation: parsed.explanationGu,
          });
        }
        return rows;
      });

      await QuestionTranslation.bulkCreate(questionTranslationsPayload, { transaction });

      // 3. Bulk insert options (4 per question)
      onProgress?.({
        type: 'progress',
        stage: `Saving ${parsedRows.length * 4} answer options...`,
        percent: 70,
        current: parsedRows.length,
        total,
      });

      const optionsPayload = createdQuestions.flatMap((q, qIdx) => {
        const parsed = parsedRows[qIdx]!;
        return parsed.options.map((opt, oIdx) => ({
          questionId: q.id,
          displayOrder: oIdx + 1,
          isCorrect: opt.isCorrect,
        }));
      });

      const createdOptions = await QuestionOption.bulkCreate(optionsPayload, {
        returning: true,
        transaction,
      });

      // 4. Bulk insert option translations (EN + GU)
      onProgress?.({
        type: 'progress',
        stage: `Saving bilingual option texts (${createdOptions.length * 2} rows)...`,
        percent: 85,
        current: parsedRows.length,
        total,
      });

      const optionTranslationsPayload = createdOptions.flatMap((option, idx) => {
        const qIdx = Math.floor(idx / 4);
        const oIdx = idx % 4;
        const parsed = parsedRows[qIdx]!;
        const opt = parsed.options[oIdx]!;
        const rows: Array<{
          optionId: string;
          languageCode: 'en' | 'gu';
          optionText: string;
        }> = [];
        if (parsed.questionEn && opt.en) {
          rows.push({
            optionId: option.id,
            languageCode: 'en',
            optionText: opt.en,
          });
        }
        if (parsed.questionGu && opt.gu) {
          rows.push({
            optionId: option.id,
            languageCode: 'gu',
            optionText: opt.gu,
          });
        }
        return rows;
      });

      await QuestionOptionTranslation.bulkCreate(optionTranslationsPayload, { transaction });

      // 5. Link all questions to the exam paper in one bulk insert
      if (examPaperId) {
        onProgress?.({
          type: 'progress',
          stage: `Assigning ${createdQuestions.length} question(s) to exam paper...`,
          percent: 95,
          current: parsedRows.length,
          total,
        });

        await ExamPaperQuestion.bulkCreate(
          createdQuestions.map((q) => ({
            examPaperId,
            questionId: q.id,
            displayOrder: nextOrder++,
          })),
          { transaction }
        );
        assignedCount = createdQuestions.length;
      }
    });

    onProgress?.({
      type: 'progress',
      stage: 'Completed',
      percent: 100,
      current: total,
      total,
    });

    return {
      totalRows: total,
      importedCount: parsedRows.length,
      assignedCount,
      errors: [],
    };
  }

  public async importQuestionsJson(
    items: Array<{
      questionTextEn?: string;
      questionTextGu?: string;
      questionImageUrlEn?: string | null;
      questionImageUrlGu?: string | null;
      options: Array<{
        textEn?: string;
        textGu?: string;
        imageUrlEn?: string | null;
        imageUrlGu?: string | null;
        isCorrect: boolean;
      }>;
      difficulty?: DifficultyLevel;
      subject?: string | null;
      topic?: string | null;
    }>,
    userId: string,
    examPaperId?: string
  ): Promise<ImportQuestionsResultDto> {
    if (!sequelize) {
      throw new HttpError(500, 'Database connection is not configured');
    }

    if (!Array.isArray(items) || items.length === 0) {
      throw new HttpError(400, 'Provide at least one question to import');
    }

    const errors: ImportRowErrorDto[] = [];
    items.forEach((item, idx) => {
      const rowErrors: string[] = [];
      const hasEnQ = Boolean(item.questionTextEn?.trim() || item.questionImageUrlEn);
      const hasGuQ = Boolean(item.questionTextGu?.trim() || item.questionImageUrlGu);
      if (!hasEnQ && !hasGuQ) {
        rowErrors.push('Question must have English or Gujarati text/image');
      }
      if (!Array.isArray(item.options) || item.options.length !== 4) {
        rowErrors.push('Exactly 4 options are required');
      } else {
        const correctCount = item.options.filter((o) => o.isCorrect).length;
        if (correctCount !== 1) {
          rowErrors.push('Exactly one correct option must be selected');
        }
        item.options.forEach((o, oIdx) => {
          const hasAny = Boolean(
            o.textEn?.trim() || o.textGu?.trim() || o.imageUrlEn || o.imageUrlGu
          );
          if (!hasAny) {
            rowErrors.push(`Option ${['A', 'B', 'C', 'D'][oIdx]} is empty`);
          }
        });
      }
      if (rowErrors.length > 0) {
        errors.push({ row: idx + 1, errors: rowErrors });
      }
    });

    if (errors.length > 0) {
      return {
        totalRows: items.length,
        importedCount: 0,
        assignedCount: 0,
        errors,
      };
    }

    // Upload any base64 data URL images to Cloudinary when configured (before DB transaction)
    const normalizedItems = await Promise.all(
      items.map(async (item) => {
        if (!isCloudinaryConfigured()) return item;
        const [questionImageUrlEn, questionImageUrlGu, options] = await Promise.all([
          resolveImageForStorage(item.questionImageUrlEn, 'questions'),
          resolveImageForStorage(item.questionImageUrlGu, 'questions'),
          Promise.all(
            item.options.map(async (opt) => {
              const [imageUrlEn, imageUrlGu] = await Promise.all([
                resolveImageForStorage(opt.imageUrlEn, 'options'),
                resolveImageForStorage(opt.imageUrlGu, 'options'),
              ]);
              return { ...opt, imageUrlEn, imageUrlGu };
            })
          ),
        ]);
        return {
          ...item,
          questionImageUrlEn,
          questionImageUrlGu,
          options,
        };
      })
    );

    let assignedCount = 0;

    await sequelize.transaction(async (transaction) => {
      let nextOrder = 1;
      if (examPaperId) {
        const exam = await ExamPaper.findByPk(examPaperId, { transaction });
        if (!exam) {
          throw new HttpError(404, 'Exam paper not found');
        }
        const maxOrder = (await ExamPaperQuestion.max('displayOrder', {
          where: { examPaperId },
          transaction,
        })) as number | null;
        nextOrder = (maxOrder ?? 0) + 1;
      }

      const createdQuestions = await Question.bulkCreate(
        normalizedItems.map((item) => ({
          subject: item.subject?.trim() || null,
          topic: item.topic?.trim() || null,
          difficulty: item.difficulty ?? 'MEDIUM',
          imageUrl: item.questionImageUrlEn ?? item.questionImageUrlGu ?? null,
          isActive: true,
          createdBy: userId,
          updatedBy: userId,
        })),
        { returning: true, transaction }
      );

      const qTranslationsPayload: Array<{
        questionId: string;
        languageCode: 'en' | 'gu';
        questionText: string;
        explanation: string | null;
        imageUrl: string | null;
      }> = [];

      createdQuestions.forEach((q, idx) => {
        const item = normalizedItems[idx]!;
        if (item.questionTextEn?.trim() || item.questionImageUrlEn) {
          qTranslationsPayload.push({
            questionId: q.id,
            languageCode: 'en',
            questionText: item.questionTextEn?.trim() || '(Image question)',
            explanation: null,
            imageUrl: item.questionImageUrlEn ?? null,
          });
        }
        if (item.questionTextGu?.trim() || item.questionImageUrlGu) {
          qTranslationsPayload.push({
            questionId: q.id,
            languageCode: 'gu',
            questionText: item.questionTextGu?.trim() || '(Image question)',
            explanation: null,
            imageUrl: item.questionImageUrlGu ?? null,
          });
        }
      });

      if (qTranslationsPayload.length > 0) {
        await QuestionTranslation.bulkCreate(qTranslationsPayload, { transaction });
      }

      const optionsPayload = createdQuestions.flatMap((q, qIdx) => {
        const item = normalizedItems[qIdx]!;
        return item.options.map((opt, oIdx) => ({
          questionId: q.id,
          displayOrder: oIdx + 1,
          isCorrect: opt.isCorrect,
          imageUrl: opt.imageUrlEn ?? opt.imageUrlGu ?? null,
        }));
      });

      const createdOptions = await QuestionOption.bulkCreate(optionsPayload, {
        returning: true,
        transaction,
      });

      const optTranslationsPayload: Array<{
        optionId: string;
        languageCode: 'en' | 'gu';
        optionText: string;
        imageUrl: string | null;
      }> = [];

      createdOptions.forEach((option, idx) => {
        const qIdx = Math.floor(idx / 4);
        const oIdx = idx % 4;
        const item = normalizedItems[qIdx]!;
        const opt = item.options[oIdx]!;
        const hasEnQ = Boolean(item.questionTextEn?.trim() || item.questionImageUrlEn);
        const hasGuQ = Boolean(item.questionTextGu?.trim() || item.questionImageUrlGu);

        if (hasEnQ && (opt.textEn?.trim() || opt.imageUrlEn)) {
          optTranslationsPayload.push({
            optionId: option.id,
            languageCode: 'en',
            optionText: opt.textEn?.trim() || '(Image option)',
            imageUrl: opt.imageUrlEn ?? null,
          });
        }
        if (hasGuQ && (opt.textGu?.trim() || opt.imageUrlGu)) {
          optTranslationsPayload.push({
            optionId: option.id,
            languageCode: 'gu',
            optionText: opt.textGu?.trim() || '(Image option)',
            imageUrl: opt.imageUrlGu ?? null,
          });
        }
      });

      if (optTranslationsPayload.length > 0) {
        await QuestionOptionTranslation.bulkCreate(optTranslationsPayload, { transaction });
      }

      if (examPaperId) {
        await ExamPaperQuestion.bulkCreate(
          createdQuestions.map((q) => ({
            examPaperId,
            questionId: q.id,
            displayOrder: nextOrder++,
          })),
          { transaction }
        );
        assignedCount = createdQuestions.length;
      }
    });

    return {
      totalRows: items.length,
      importedCount: items.length,
      assignedCount,
      errors: [],
    };
  }
}

export const importsService = new ImportsService();
