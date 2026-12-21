import { Router } from 'express';
import { createNoticeSchema, updateNoticeSchema } from '@mock-exam/validations';
import { authenticate, requirePermission } from '../../middlewares/auth.middleware.js';
import { noticesService } from './notices.service.js';

const noticesRouter = Router();

noticesRouter.use(authenticate);

// Active notices for the dashboard notice board (all authenticated users)
noticesRouter.get('/active', async (req, res, next) => {
  try {
    const data = await noticesService.listActive(
      req.query.limit ? Number(req.query.limit) : undefined
    );
    res.json({
      status: 'success',
      message: 'Active notices fetched successfully',
      data,
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    next(error);
  }
});

// Admin management routes
noticesRouter.get('/', requirePermission('notices:manage'), async (req, res, next) => {
  try {
    const data = await noticesService.listAll({
      search: typeof req.query.search === 'string' ? req.query.search : undefined,
      isActive: typeof req.query.isActive === 'string' ? req.query.isActive : undefined,
      page: req.query.page ? Number(req.query.page) : undefined,
      limit: req.query.limit ? Number(req.query.limit) : undefined,
    });
    res.json({
      status: 'success',
      message: 'Notices fetched successfully',
      data,
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    next(error);
  }
});

noticesRouter.post('/', requirePermission('notices:manage'), async (req, res, next) => {
  try {
    const parsed = createNoticeSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        status: 'error',
        message: parsed.error.issues[0]?.message ?? 'Invalid notice payload',
        timestamp: new Date().toISOString(),
      });
      return;
    }

    const data = await noticesService.createNotice(parsed.data, req.user!.id);
    res.status(201).json({
      status: 'success',
      message: 'Notice created successfully',
      data,
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    next(error);
  }
});

noticesRouter.put('/:id', requirePermission('notices:manage'), async (req, res, next) => {
  try {
    const parsed = updateNoticeSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        status: 'error',
        message: parsed.error.issues[0]?.message ?? 'Invalid notice payload',
        timestamp: new Date().toISOString(),
      });
      return;
    }

    const data = await noticesService.updateNotice(String(req.params.id), parsed.data);
    res.json({
      status: 'success',
      message: 'Notice updated successfully',
      data,
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    next(error);
  }
});

noticesRouter.delete('/:id', requirePermission('notices:manage'), async (req, res, next) => {
  try {
    await noticesService.deleteNotice(String(req.params.id));
    res.json({
      status: 'success',
      message: 'Notice deleted successfully',
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    next(error);
  }
});

export { noticesRouter };

