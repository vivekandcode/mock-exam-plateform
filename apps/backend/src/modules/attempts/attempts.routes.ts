import { Router } from 'express';
import { saveAttemptAnswerSchema, startAttemptSchema } from '@mock-exam/validations';
import { authenticate, requirePermission } from '../../middlewares/auth.middleware.js';
import { attemptsService } from './attempts.service.js';

const attemptsRouter = Router();

attemptsRouter.use(authenticate);

// List published exams available for taking (with ongoing attempt status)
attemptsRouter.get('/available-exams', requirePermission('exams:read'), async (req, res, next) => {
  try {
    const result = await attemptsService.listAvailableExams(req.user!.id, {
      search: typeof req.query.search === 'string' ? req.query.search : undefined,
      publishedFrom:
        typeof req.query.publishedFrom === 'string' ? req.query.publishedFrom : undefined,
      publishedTo:
        typeof req.query.publishedTo === 'string' ? req.query.publishedTo : undefined,
      page: req.query.page ? Number(req.query.page) : undefined,
      limit: req.query.limit ? Number(req.query.limit) : undefined,
    });
    res.json({
      status: 'success',
      message: 'Available exams fetched successfully',
      data: result,
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    next(error);
  }
});

// Get exam description & rules before launching
attemptsRouter.get(
  '/exams/:examPaperId/rules',
  requirePermission('exams:read'),
  async (req, res, next) => {
    try {
      const data = await attemptsService.getExamRules(
        String(req.params.examPaperId),
        req.user!.id
      );
      res.json({
        status: 'success',
        message: 'Exam rules fetched successfully',
        data,
        timestamp: new Date().toISOString(),
      });
    } catch (error) {
      next(error);
    }
  }
);

// List current user's attempt history
attemptsRouter.get('/history', requirePermission('results:read_own'), async (req, res, next) => {
  try {
    const result = await attemptsService.listMyAttempts(
      req.user!.id,
      req.query.page ? Number(req.query.page) : undefined,
      req.query.limit ? Number(req.query.limit) : undefined
    );
    res.json({
      status: 'success',
      message: 'Attempt history fetched successfully',
      data: result,
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    next(error);
  }
});

// Start or resume an exam attempt (creates exam_attempts row on Launch Exam)
attemptsRouter.post('/start', requirePermission('attempts:create'), async (req, res, next) => {
  try {
    const parsed = startAttemptSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        status: 'error',
        message: parsed.error.issues[0]?.message ?? 'Invalid request payload',
        timestamp: new Date().toISOString(),
      });
      return;
    }

    const data = await attemptsService.startOrResumeAttempt(
      parsed.data.examPaperId,
      req.user!.id
    );
    res.status(data.resumed ? 200 : 201).json({
      status: 'success',
      message: data.resumed ? 'Resumed ongoing exam attempt' : 'Exam attempt started',
      data,
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    next(error);
  }
});

// Get live attempt session (auto-expires if past expiresAt)
attemptsRouter.get('/:attemptId', requirePermission('attempts:create'), async (req, res, next) => {
  try {
    const data = await attemptsService.getAttemptSession(
      String(req.params.attemptId),
      req.user!.id
    );
    res.json({
      status: 'success',
      message: 'Attempt session fetched successfully',
      data,
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    next(error);
  }
});

// Save or clear an answer / mark for review
attemptsRouter.put(
  '/:attemptId/answers',
  requirePermission('attempts:create'),
  async (req, res, next) => {
    try {
      const parsed = saveAttemptAnswerSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({
          status: 'error',
          message: parsed.error.issues[0]?.message ?? 'Invalid answer payload',
          timestamp: new Date().toISOString(),
        });
        return;
      }

      const data = await attemptsService.saveAnswer(
        String(req.params.attemptId),
        req.user!.id,
        parsed.data
      );
      res.json({
        status: 'success',
        message: 'Answer saved',
        data,
        timestamp: new Date().toISOString(),
      });
    } catch (error) {
      next(error);
    }
  }
);

// Submit attempt and evaluate result
attemptsRouter.post(
  '/:attemptId/submit',
  requirePermission('attempts:create'),
  async (req, res, next) => {
    try {
      const data = await attemptsService.submitAttempt(
        String(req.params.attemptId),
        req.user!.id
      );
      res.json({
        status: 'success',
        message: 'Exam submitted successfully',
        data,
        timestamp: new Date().toISOString(),
      });
    } catch (error) {
      next(error);
    }
  }
);

// Get result for a completed/expired attempt
attemptsRouter.get(
  '/:attemptId/result',
  requirePermission('results:read_own'),
  async (req, res, next) => {
    try {
      const isAdminOrRoot = req.user!.role === 'ADMIN' || req.user!.role === 'ROOT';
      const data = await attemptsService.getResult(
        String(req.params.attemptId),
        req.user!.id,
        isAdminOrRoot
      );
      res.json({
        status: 'success',
        message: 'Result fetched successfully',
        data,
        timestamp: new Date().toISOString(),
      });
    } catch (error) {
      next(error);
    }
  }
);

// Get paginated question-by-question review for a completed/expired attempt
attemptsRouter.get(
  '/:attemptId/result/questions',
  requirePermission('results:read_own'),
  async (req, res, next) => {
    try {
      const isAdminOrRoot = req.user!.role === 'ADMIN' || req.user!.role === 'ROOT';
      const data = await attemptsService.getResultQuestions(
        String(req.params.attemptId),
        req.user!.id,
        isAdminOrRoot,
        req.query.page ? Number(req.query.page) : undefined,
        req.query.limit ? Number(req.query.limit) : undefined
      );
      res.json({
        status: 'success',
        message: 'Result questions fetched successfully',
        data,
        timestamp: new Date().toISOString(),
      });
    } catch (error) {
      next(error);
    }
  }
);

export { attemptsRouter };
