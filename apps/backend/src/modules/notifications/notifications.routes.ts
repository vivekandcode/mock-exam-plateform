import { Router } from 'express';
import { authenticate } from '../../middlewares/auth.middleware.js';
import { notificationsService } from './notifications.service.js';

const notificationsRouter = Router();

notificationsRouter.use(authenticate);

notificationsRouter.get('/', async (req, res, next) => {
  try {
    const data = await notificationsService.listForUser(
      req.user!.id,
      req.query.page ? Number(req.query.page) : undefined,
      req.query.limit ? Number(req.query.limit) : undefined
    );
    res.json({
      status: 'success',
      message: 'Notifications fetched successfully',
      data,
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    next(error);
  }
});

notificationsRouter.patch('/read-all', async (req, res, next) => {
  try {
    await notificationsService.markAllAsRead(req.user!.id);
    res.json({
      status: 'success',
      message: 'All notifications marked as read',
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    next(error);
  }
});

notificationsRouter.patch('/:id/read', async (req, res, next) => {
  try {
    const data = await notificationsService.markAsRead(String(req.params.id), req.user!.id);
    res.json({
      status: 'success',
      message: 'Notification marked as read',
      data,
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    next(error);
  }
});

export { notificationsRouter };

