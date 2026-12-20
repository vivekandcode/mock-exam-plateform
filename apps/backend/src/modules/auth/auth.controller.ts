import type { NextFunction, Request, Response } from 'express';
import { loginSchema, refreshTokenSchema, registerSchema } from '@mock-exam/validations';
import { authService } from './auth.service.js';

export class AuthController {
  public register = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const parsed = registerSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({
          status: 'error',
          message: parsed.error.issues[0]?.message ?? 'Invalid registration data',
          errors: parsed.error.flatten().fieldErrors,
          timestamp: new Date().toISOString(),
        });
        return;
      }

      const data = await authService.register(parsed.data);
      res.status(201).json({
        status: 'success',
        message: 'Account created successfully',
        data,
        timestamp: new Date().toISOString(),
      });
    } catch (error) {
      next(error);
    }
  };

  public login = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const parsed = loginSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({
          status: 'error',
          message: parsed.error.issues[0]?.message ?? 'Invalid login credentials',
          errors: parsed.error.flatten().fieldErrors,
          timestamp: new Date().toISOString(),
        });
        return;
      }

      const data = await authService.login(parsed.data);
      res.status(200).json({
        status: 'success',
        message: 'Login successful',
        data,
        timestamp: new Date().toISOString(),
      });
    } catch (error) {
      next(error);
    }
  };

  public refresh = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const parsed = refreshTokenSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({
          status: 'error',
          message: parsed.error.issues[0]?.message ?? 'Refresh token is required',
          timestamp: new Date().toISOString(),
        });
        return;
      }

      const data = await authService.refresh(parsed.data.refreshToken);
      res.status(200).json({
        status: 'success',
        message: 'Token refreshed',
        data,
        timestamp: new Date().toISOString(),
      });
    } catch (error) {
      next(error);
    }
  };

  public me = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      if (!req.user) {
        res.status(401).json({
          status: 'error',
          message: 'Authentication required',
          timestamp: new Date().toISOString(),
        });
        return;
      }

      const user = await authService.getMe(req.user.id);
      res.status(200).json({
        status: 'success',
        message: 'Current user fetched',
        data: { user },
        timestamp: new Date().toISOString(),
      });
    } catch (error) {
      next(error);
    }
  };
}

export const authController = new AuthController();
