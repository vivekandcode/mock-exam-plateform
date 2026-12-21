import { Router } from 'express';
import { authenticate } from '../../middlewares/auth.middleware.js';
import { dashboardService } from './dashboard.service.js';

const dashboardRouter = Router();

dashboardRouter.use(authenticate);

dashboardRouter.get('/summary', async (req, res, next) => {
  try {
    const data = await dashboardService.getSummary(req.user!);
    res.json({
      status: 'success',
      message: 'Dashboard summary fetched successfully',
      data,
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    next(error);
  }
});

export { dashboardRouter };

