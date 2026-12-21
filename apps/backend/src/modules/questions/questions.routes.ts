import { Router } from 'express';
import { createQuestionSchema, updateQuestionSchema } from '@mock-exam/validations';
import { authenticate, requirePermission } from '../../middlewares/auth.middleware.js';
import { questionsService } from './questions.service.js';

const questionsRouter = Router();

questionsRouter.use(authenticate);

questionsRouter.get('/', requirePermission('questions:read'), async (req, res, next) => {
  try {
    const result = await questionsService.listQuestions({
      search: typeof req.query.search === 'string' ? req.query.search : undefined,
      subject: typeof req.query.subject === 'string' ? req.query.subject : undefined,
      topic: typeof req.query.topic === 'string' ? req.query.topic : undefined,
      difficulty: typeof req.query.difficulty === 'string' ? req.query.difficulty : undefined,
      excludeExamId:
        typeof req.query.excludeExamId === 'string' ? req.query.excludeExamId : undefined,
      page: req.query.page ? Number(req.query.page) : undefined,
      limit: req.query.limit ? Number(req.query.limit) : undefined,
    });
    res.json({
      status: 'success',
      message: 'Questions fetched successfully',
      data: result,
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    next(error);
  }
});

questionsRouter.get('/:id', requirePermission('questions:read'), async (req, res, next) => {
  try {
    const question = await questionsService.getQuestionById(String(req.params.id));
    res.json({
      status: 'success',
      message: 'Question fetched successfully',
      data: question,
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    next(error);
  }
});

questionsRouter.post('/', requirePermission('questions:create'), async (req, res, next) => {
  try {
    const parsed = createQuestionSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        status: 'error',
        message: parsed.error.issues[0]?.message ?? 'Invalid question payload',
        timestamp: new Date().toISOString(),
      });
      return;
    }

    const question = await questionsService.createQuestion(parsed.data, req.user!.id);
    res.status(201).json({
      status: 'success',
      message: 'Question created successfully',
      data: question,
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    next(error);
  }
});

questionsRouter.put('/:id', requirePermission('questions:update'), async (req, res, next) => {
  try {
    const parsed = updateQuestionSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        status: 'error',
        message: parsed.error.issues[0]?.message ?? 'Invalid question payload',
        timestamp: new Date().toISOString(),
      });
      return;
    }

    const question = await questionsService.updateQuestion(
      String(req.params.id),
      parsed.data,
      req.user!.id
    );
    res.json({
      status: 'success',
      message: 'Question updated successfully',
      data: question,
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    next(error);
  }
});

questionsRouter.delete('/:id', requirePermission('questions:delete'), async (req, res, next) => {
  try {
    await questionsService.deleteQuestion(String(req.params.id));
    res.json({
      status: 'success',
      message: 'Question deleted successfully',
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    next(error);
  }
});

export { questionsRouter };
