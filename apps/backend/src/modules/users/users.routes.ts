import { Router } from 'express';
import { updateUserSchema } from '@mock-exam/validations';
import { authenticate, requirePermission } from '../../middlewares/auth.middleware.js';
import { usersService } from './users.service.js';

const usersRouter = Router();

usersRouter.use(authenticate);

usersRouter.get('/', requirePermission('users:read'), async (req, res, next) => {
  try {
    const result = await usersService.listUsers({
      search: typeof req.query.search === 'string' ? req.query.search : undefined,
      roleId: typeof req.query.roleId === 'string' ? req.query.roleId : undefined,
      isActive: typeof req.query.isActive === 'string' ? req.query.isActive : undefined,
      page: req.query.page ? Number(req.query.page) : undefined,
      limit: req.query.limit ? Number(req.query.limit) : undefined,
    });
    res.json({
      status: 'success',
      message: 'Users fetched successfully',
      data: result,
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    next(error);
  }
});

usersRouter.get('/:id', requirePermission('users:read'), async (req, res, next) => {
  try {
    const user = await usersService.getUserById(String(req.params.id));
    res.json({
      status: 'success',
      message: 'User fetched successfully',
      data: user,
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    next(error);
  }
});

usersRouter.put('/:id', requirePermission('users:manage'), async (req, res, next) => {
  try {
    const parsed = updateUserSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        status: 'error',
        message: parsed.error.issues[0]?.message ?? 'Invalid user update payload',
        timestamp: new Date().toISOString(),
      });
      return;
    }

    const user = await usersService.updateUser(
      String(req.params.id),
      parsed.data,
      req.user!
    );
    res.json({
      status: 'success',
      message: 'User updated successfully',
      data: user,
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    next(error);
  }
});

usersRouter.delete('/:id', requirePermission('users:manage'), async (req, res, next) => {
  try {
    await usersService.deleteUser(String(req.params.id), req.user!);
    res.json({
      status: 'success',
      message: 'User deleted successfully',
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    next(error);
  }
});

export { usersRouter };

