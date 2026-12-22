import { Router } from 'express';
import { healthRouter } from './health.routes.js';
import { authRouter } from '../modules/auth/auth.routes.js';
import { rolesRouter } from '../modules/roles/roles.routes.js';
import { examsRouter } from '../modules/exams/exams.routes.js';
import { questionsRouter } from '../modules/questions/questions.routes.js';
import { importsRouter } from '../modules/imports/imports.routes.js';
import { attemptsRouter } from '../modules/attempts/attempts.routes.js';
import { usersRouter } from '../modules/users/users.routes.js';
import { noticesRouter } from '../modules/notices/notices.routes.js';
import { notificationsRouter } from '../modules/notifications/notifications.routes.js';
import { dashboardRouter } from '../modules/dashboard/dashboard.routes.js';
import { reportsRouter } from '../modules/reports/reports.routes.js';
import { uploadsRouter } from '../modules/uploads/uploads.routes.js';

const apiRouter = Router();

apiRouter.use('/health', healthRouter);
apiRouter.use('/auth', authRouter);
apiRouter.use('/roles', rolesRouter);
apiRouter.use('/exams', examsRouter);
apiRouter.use('/questions', questionsRouter);
apiRouter.use('/imports', importsRouter);
apiRouter.use('/attempts', attemptsRouter);
apiRouter.use('/users', usersRouter);
apiRouter.use('/notices', noticesRouter);
apiRouter.use('/notifications', notificationsRouter);
apiRouter.use('/dashboard', dashboardRouter);
apiRouter.use('/reports', reportsRouter);
apiRouter.use('/uploads', uploadsRouter);

export { apiRouter };
