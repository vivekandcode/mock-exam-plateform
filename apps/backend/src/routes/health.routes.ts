import { Router } from 'express';
import type { HealthCheckResponse } from '@mock-exam/validations';

const healthRouter = Router();

healthRouter.get('/', (_req, res) => {
  const payload: HealthCheckResponse = {
    status: 'ok',
    message: 'Mock Exam Platform API is healthy',
    timestamp: new Date().toISOString(),
  };

  res.status(200).json(payload);
});

export { healthRouter };
