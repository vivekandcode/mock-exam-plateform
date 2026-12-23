import { Router } from 'express';
import { authenticate, requireRole } from '../../middlewares/auth.middleware.js';
import { authController } from './auth.controller.js';

const authRouter = Router();

authRouter.post('/register', authController.register);
authRouter.post('/login', authController.login);
authRouter.post('/refresh', authController.refresh);
authRouter.post('/forgot-password', authController.forgotPassword);
authRouter.post('/verify-reset-otp', authController.verifyResetOtp);
authRouter.post('/reset-password', authController.resetPassword);
authRouter.get('/me', authenticate, authController.me);
authRouter.get('/admin-check', authenticate, requireRole('ADMIN'), (_req, res) => {
  res.status(200).json({
    status: 'success',
    message: 'Admin access verified',
    timestamp: new Date().toISOString(),
  });
});

export { authRouter };
