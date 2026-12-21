import { Router } from 'express';
import {
  assignQuestionsSchema,
  createExamPaperSchema,
  updateExamPaperSchema,
} from '@mock-exam/validations';
import { authenticate, requirePermission } from '../../middlewares/auth.middleware.js';
import { examsService } from './exams.service.js';

const examsRouter = Router();

examsRouter.use(authenticate);

examsRouter.get('/', requirePermission('exams:read'), async (req, res, next) => {
  try {
    const result = await examsService.listExams({
      search: typeof req.query.search === 'string' ? req.query.search : undefined,
      status: typeof req.query.status === 'string' ? req.query.status : undefined,
      page: req.query.page ? Number(req.query.page) : undefined,
      limit: req.query.limit ? Number(req.query.limit) : undefined,
    });
    res.json({
      status: 'success',
      message: 'Exam papers fetched successfully',
      data: result,
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    next(error);
  }
});

examsRouter.get('/:id/questions', requirePermission('exams:read'), async (req, res, next) => {
  try {
    const result = await examsService.listExamQuestions(
      String(req.params.id),
      req.query.page ? Number(req.query.page) : undefined,
      req.query.limit ? Number(req.query.limit) : undefined
    );
    res.json({
      status: 'success',
      message: 'Exam questions fetched successfully',
      data: result,
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    next(error);
  }
});

examsRouter.get('/:id', requirePermission('exams:read'), async (req, res, next) => {
  try {
    const exam = await examsService.getExamById(String(req.params.id));
    res.json({
      status: 'success',
      message: 'Exam paper fetched successfully',
      data: exam,
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    next(error);
  }
});

examsRouter.post('/', requirePermission('exams:create'), async (req, res, next) => {
  try {
    const parsed = createExamPaperSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        status: 'error',
        message: parsed.error.issues[0]?.message ?? 'Invalid exam paper payload',
        timestamp: new Date().toISOString(),
      });
      return;
    }

    const exam = await examsService.createExam(parsed.data, req.user!.id);
    res.status(201).json({
      status: 'success',
      message: 'Exam paper created successfully',
      data: exam,
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    next(error);
  }
});

examsRouter.put('/:id', requirePermission('exams:update'), async (req, res, next) => {
  try {
    const parsed = updateExamPaperSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        status: 'error',
        message: parsed.error.issues[0]?.message ?? 'Invalid exam paper payload',
        timestamp: new Date().toISOString(),
      });
      return;
    }

    const exam = await examsService.updateExam(
      String(req.params.id),
      parsed.data,
      req.user!.id
    );
    res.json({
      status: 'success',
      message: 'Exam paper updated successfully',
      data: exam,
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    next(error);
  }
});

examsRouter.delete('/:id', requirePermission('exams:delete'), async (req, res, next) => {
  try {
    await examsService.deleteExam(String(req.params.id));
    res.json({
      status: 'success',
      message: 'Exam paper deleted successfully',
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    next(error);
  }
});

examsRouter.post('/:id/questions', requirePermission('exams:update'), async (req, res, next) => {
  try {
    const parsed = assignQuestionsSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        status: 'error',
        message: parsed.error.issues[0]?.message ?? 'Invalid question assignment payload',
        timestamp: new Date().toISOString(),
      });
      return;
    }

    const exam = await examsService.assignQuestions(String(req.params.id), parsed.data);
    res.json({
      status: 'success',
      message: 'Questions assigned successfully',
      data: exam,
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    next(error);
  }
});

examsRouter.delete(
  '/:id/questions/:questionId',
  requirePermission('exams:update'),
  async (req, res, next) => {
    try {
      const exam = await examsService.removeQuestion(
        String(req.params.id),
        String(req.params.questionId)
      );
      res.json({
        status: 'success',
        message: 'Question removed from exam paper',
        data: exam,
        timestamp: new Date().toISOString(),
      });
    } catch (error) {
      next(error);
    }
  }
);

export { examsRouter };
