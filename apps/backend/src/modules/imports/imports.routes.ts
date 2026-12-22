import { Router } from 'express';
import multer from 'multer';
import { authenticate, requirePermission } from '../../middlewares/auth.middleware.js';
import { importsService } from './imports.service.js';

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 },
});

const importsRouter = Router();

importsRouter.use(authenticate);

importsRouter.get('/template', requirePermission('imports:execute'), (_req, res) => {
  const buffer = importsService.generateTemplateBuffer();
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader(
    'Content-Disposition',
    'attachment; filename="questions-import-template.csv"'
  );
  res.send(buffer);
});

importsRouter.post(
  '/questions',
  requirePermission('imports:execute'),
  upload.single('file'),
  async (req, res, next) => {
    const wantsStream = req.query.stream === 'true';

    try {
      if (!req.file) {
        res.status(400).json({
          status: 'error',
          message: 'Please upload a .csv file',
          timestamp: new Date().toISOString(),
        });
        return;
      }

      if (!req.file.originalname.toLowerCase().endsWith('.csv')) {
        res.status(400).json({
          status: 'error',
          message: 'Only .csv files are supported',
          timestamp: new Date().toISOString(),
        });
        return;
      }

      const examPaperId =
        typeof req.body?.examPaperId === 'string' && req.body.examPaperId.trim()
          ? req.body.examPaperId.trim()
          : undefined;

      if (wantsStream) {
        res.setHeader('Content-Type', 'application/x-ndjson; charset=utf-8');
        res.setHeader('Cache-Control', 'no-cache');
        res.setHeader('Connection', 'keep-alive');
        res.setHeader('X-Accel-Buffering', 'no');
        res.flushHeaders();

        const writeEvent = (payload: unknown) => {
          res.write(`${JSON.stringify(payload)}\n`);
        };

        try {
          const result = await importsService.importQuestionsFromBuffer(
            req.file.buffer,
            req.user!.id,
            examPaperId,
            (event) => writeEvent(event)
          );

          if (result.errors.length > 0) {
            writeEvent({
              type: 'error',
              message: `Import rejected due to validation errors in ${result.errors.length} row(s)`,
              data: result,
            });
          } else {
            writeEvent({
              type: 'done',
              message: `Successfully imported ${result.importedCount} question(s)`,
              data: result,
            });
          }
        } catch (streamError) {
          const message =
            streamError instanceof Error ? streamError.message : 'Internal Server Error';
          writeEvent({ type: 'error', message });
        } finally {
          res.end();
        }
        return;
      }

      const result = await importsService.importQuestionsFromBuffer(
        req.file.buffer,
        req.user!.id,
        examPaperId
      );

      if (result.errors.length > 0) {
        res.status(400).json({
          status: 'error',
          message: `Import rejected due to validation errors in ${result.errors.length} row(s)`,
          data: result,
          timestamp: new Date().toISOString(),
        });
        return;
      }

      res.status(201).json({
        status: 'success',
        message: `Successfully imported ${result.importedCount} question(s)`,
        data: result,
        timestamp: new Date().toISOString(),
      });
    } catch (error) {
      next(error);
    }
  }
);

importsRouter.post(
  '/questions-json',
  requirePermission('imports:execute'),
  async (req, res, next) => {
    try {
      const questions = Array.isArray(req.body?.questions) ? req.body.questions : [];
      const examPaperId =
        typeof req.body?.examPaperId === 'string' && req.body.examPaperId.trim()
          ? req.body.examPaperId.trim()
          : undefined;

      const result = await importsService.importQuestionsJson(
        questions,
        req.user!.id,
        examPaperId
      );

      if (result.errors.length > 0) {
        res.status(400).json({
          status: 'error',
          message: `Import rejected due to validation errors in ${result.errors.length} question(s)`,
          data: result,
          timestamp: new Date().toISOString(),
        });
        return;
      }

      res.status(201).json({
        status: 'success',
        message: `Successfully imported ${result.importedCount} question(s)`,
        data: result,
        timestamp: new Date().toISOString(),
      });
    } catch (error) {
      next(error);
    }
  }
);

export { importsRouter };
