import { Router } from 'express';
import {
  createFeedbackReportSchema,
  updateFeedbackReportSchema,
} from '@mock-exam/validations';
import { authenticate, requirePermission } from '../../middlewares/auth.middleware.js';
import { reportsService } from './reports.service.js';

const reportsRouter = Router();

reportsRouter.use(authenticate);

// Current user's own bug reports / improvement suggestions
reportsRouter.get('/my', async (req, res, next) => {
  try {
    const data = await reportsService.listMyReports(req.user!.id, {
      type: typeof req.query.type === 'string' ? req.query.type : undefined,
      status: typeof req.query.status === 'string' ? req.query.status : undefined,
      search: typeof req.query.search === 'string' ? req.query.search : undefined,
      page: req.query.page ? Number(req.query.page) : undefined,
      limit: req.query.limit ? Number(req.query.limit) : undefined,
    });
    res.json({
      status: 'success',
      message: 'Your reports fetched successfully',
      data,
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    next(error);
  }
});

// Create a new bug report or improvement suggestion
reportsRouter.post('/', async (req, res, next) => {
  try {
    const parsed = createFeedbackReportSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        status: 'error',
        message: parsed.error.issues[0]?.message ?? 'Invalid report payload',
        timestamp: new Date().toISOString(),
      });
      return;
    }

    const data = await reportsService.createReport(parsed.data, req.user!.id);
    res.status(201).json({
      status: 'success',
      message: 'Report submitted successfully',
      data,
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    next(error);
  }
});

// Admin: list all reports from all users
reportsRouter.get('/', requirePermission('reports:manage'), async (req, res, next) => {
  try {
    const data = await reportsService.listAllReports({
      type: typeof req.query.type === 'string' ? req.query.type : undefined,
      status: typeof req.query.status === 'string' ? req.query.status : undefined,
      search: typeof req.query.search === 'string' ? req.query.search : undefined,
      page: req.query.page ? Number(req.query.page) : undefined,
      limit: req.query.limit ? Number(req.query.limit) : undefined,
    });
    res.json({
      status: 'success',
      message: 'Reports fetched successfully',
      data,
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    next(error);
  }
});

// Admin: update status and/or post response
reportsRouter.patch('/:id', requirePermission('reports:manage'), async (req, res, next) => {
  try {
    const parsed = updateFeedbackReportSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        status: 'error',
        message: parsed.error.issues[0]?.message ?? 'Invalid report update payload',
        timestamp: new Date().toISOString(),
      });
      return;
    }

    const data = await reportsService.updateReport(
      String(req.params.id),
      parsed.data,
      req.user!.id
    );
    res.json({
      status: 'success',
      message: 'Report updated successfully',
      data,
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    next(error);
  }
});

export { reportsRouter };

