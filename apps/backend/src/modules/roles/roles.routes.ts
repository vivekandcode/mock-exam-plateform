import { Router } from 'express';
import { updateRolePermissionsSchema } from '@mock-exam/validations';
import { authenticate, requirePermission } from '../../middlewares/auth.middleware.js';
import { rolesService } from './roles.service.js';

const rolesRouter = Router();

rolesRouter.use(authenticate);

rolesRouter.get('/permissions', requirePermission('roles:manage'), async (_req, res, next) => {
  try {
    const permissions = await rolesService.listPermissions();
    res.json({
      status: 'success',
      message: 'Permissions fetched successfully',
      data: permissions,
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    next(error);
  }
});

rolesRouter.get('/', requirePermission('roles:manage'), async (_req, res, next) => {
  try {
    const roles = await rolesService.listRoles();
    res.json({
      status: 'success',
      message: 'Roles fetched successfully',
      data: roles,
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    next(error);
  }
});

rolesRouter.put(
  '/:roleId/permissions',
  requirePermission('roles:manage'),
  async (req, res, next) => {
    try {
      const parsed = updateRolePermissionsSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({
          status: 'error',
          message: parsed.error.issues[0]?.message ?? 'Invalid request payload',
          timestamp: new Date().toISOString(),
        });
        return;
      }

      const roleId = String(req.params.roleId);
      const updated = await rolesService.updateRolePermissions(
        roleId,
        parsed.data.permissionIds,
        req.user!.id
      );

      res.json({
        status: 'success',
        message: 'Role permissions updated successfully',
        data: updated,
        timestamp: new Date().toISOString(),
      });
    } catch (error) {
      next(error);
    }
  }
);

export { rolesRouter };
