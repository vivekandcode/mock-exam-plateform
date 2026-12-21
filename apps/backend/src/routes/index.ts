import { Router } from 'express';
import { healthRouter } from './health.routes.js';
import { authRouter } from '../modules/auth/auth.routes.js';
import { rolesRouter } from '../modules/roles/roles.routes.js';
import { examsRouter } from '../modules/exams/exams.routes.js';
import { questionsRouter } from '../modules/questions/questions.routes.js';
import { importsRouter } from '../modules/imports/imports.routes.js';
import { attemptsRouter } from '../modules/attempts/attempts.routes.js';
import { usersRouter } from '../modules/users/users.routes.js';

const apiRouter = Router();

apiRouter.use('/health', healthRouter);
apiRouter.use('/auth', authRouter);
apiRouter.use('/roles', rolesRouter);
apiRouter.use('/exams', examsRouter);
apiRouter.use('/questions', questionsRouter);
apiRouter.use('/imports', importsRouter);
apiRouter.use('/attempts', attemptsRouter);
apiRouter.use('/users', usersRouter);

export { apiRouter };
