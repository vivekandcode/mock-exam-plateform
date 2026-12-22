import { Router } from 'express';
import {
  assignQuestionsSchema,
  createExamPaperSchema,
  updateExamPaperSchema,
} from '@mock-exam/validations';
import {
  authenticate,
  requireAnyPermission,
  requireRole,
} from '../../middlewares/auth.middleware.js';
import { examsService } from './exams.service.js';

const examsRouter = Router();

examsRouter.use(authenticate);

function hasGlobalPerm(req: Express.Request, permission: string): boolean {
  if (!req.user) return false;
  return req.user.role === 'ROOT' || req.user.permissions.includes(permission);
}

function canManageAllExamPapers(req: Express.Request): boolean {
  if (!req.user) return false;
  return (
    req.user.role === 'ROOT' ||
    req.user.role === 'ADMIN' ||
    req.user.permissions.includes('exams:update')
  );
}

examsRouter.get('/', requireAnyPermission('exams:read', 'exams:read_own'), async (req, res, next) => {
  try {
    const canReadAll = canManageAllExamPapers(req);
    const result = await examsService.listExams({
      search: typeof req.query.search === 'string' ? req.query.search : undefined,
      status: typeof req.query.status === 'string' ? req.query.status : undefined,
      createdBy: canReadAll ? undefined : req.user!.id,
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

examsRouter.get('/deleted', requireRole('ADMIN'), async (req, res, next) => {
  try {
    const result = await examsService.listDeletedExams({
      search: typeof req.query.search === 'string' ? req.query.search : undefined,
      page: req.query.page ? Number(req.query.page) : undefined,
      limit: req.query.limit ? Number(req.query.limit) : undefined,
    });
    res.json({
      status: 'success',
      message: 'Deleted exam papers fetched successfully',
      data: result,
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    next(error);
  }
});

examsRouter.delete('/:id/permanent', requireRole('ADMIN'), async (req, res, next) => {
  try {
    const data = await examsService.permanentDeleteExam(String(req.params.id));
    res.json({
      status: 'success',
      message: 'Exam paper permanently deleted',
      data,
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    next(error);
  }
});

examsRouter.get(
  '/:id/questions',
  requireAnyPermission('exams:read', 'exams:read_own'),
  async (req, res, next) => {
    try {
      const canAccessAll = canManageAllExamPapers(req);
      const result = await examsService.listExamQuestions(
        String(req.params.id),
        req.query.page ? Number(req.query.page) : undefined,
        req.query.limit ? Number(req.query.limit) : undefined,
        { userId: req.user!.id, canAccessAll }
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
  }
);

examsRouter.get(
  '/:id',
  requireAnyPermission('exams:read', 'exams:read_own'),
  async (req, res, next) => {
    try {
      const canAccessAll = canManageAllExamPapers(req);
      const exam = await examsService.getExamById(String(req.params.id), {
        userId: req.user!.id,
        canAccessAll,
      });
      res.json({
        status: 'success',
        message: 'Exam paper fetched successfully',
        data: exam,
        timestamp: new Date().toISOString(),
      });
    } catch (error) {
      next(error);
    }
  }
);

examsRouter.post(
  '/',
  requireAnyPermission('exams:create', 'exams:create_own'),
  async (req, res, next) => {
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

      const canPublishGlobally = hasGlobalPerm(req, 'exams:create');
      const exam = await examsService.createExam(
        parsed.data,
        req.user!.id,
        canPublishGlobally
      );
      res.status(201).json({
        status: 'success',
        message: 'Exam paper created successfully',
        data: exam,
        timestamp: new Date().toISOString(),
      });
    } catch (error) {
      next(error);
    }
  }
);

examsRouter.put(
  '/:id',
  requireAnyPermission('exams:update', 'exams:update_own'),
  async (req, res, next) => {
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

      const canUpdateAll = hasGlobalPerm(req, 'exams:update');
      const exam = await examsService.updateExam(
        String(req.params.id),
        parsed.data,
        req.user!.id,
        canUpdateAll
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
  }
);

examsRouter.delete(
  '/:id',
  requireAnyPermission('exams:delete', 'exams:delete_own'),
  async (req, res, next) => {
    try {
      const canDeleteAll = hasGlobalPerm(req, 'exams:delete');
      await examsService.deleteExam(String(req.params.id), {
        userId: req.user!.id,
        canDeleteAll,
      });
      res.json({
        status: 'success',
        message: 'Exam paper deleted successfully',
        timestamp: new Date().toISOString(),
      });
    } catch (error) {
      next(error);
    }
  }
);

examsRouter.post(
  '/:id/questions',
  requireAnyPermission('exams:update', 'exams:update_own'),
  async (req, res, next) => {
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

      const canUpdateAll = hasGlobalPerm(req, 'exams:update');
      const exam = await examsService.assignQuestions(String(req.params.id), parsed.data, {
        userId: req.user!.id,
        canUpdateAll,
      });
      res.json({
        status: 'success',
        message: 'Questions assigned successfully',
        data: exam,
        timestamp: new Date().toISOString(),
      });
    } catch (error) {
      next(error);
    }
  }
);

examsRouter.delete(
  '/:id/questions/:questionId',
  requireAnyPermission('exams:update', 'exams:update_own'),
  async (req, res, next) => {
    try {
      const canUpdateAll = hasGlobalPerm(req, 'exams:update');
      const exam = await examsService.removeQuestion(
        String(req.params.id),
        String(req.params.questionId),
        { userId: req.user!.id, canUpdateAll }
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
