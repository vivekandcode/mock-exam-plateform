import type { NextFunction, Request, Response } from 'express';

export interface AppError extends Error {
  statusCode?: number;
}

const GENERIC_ERROR_MESSAGE = 'Something went wrong. Please try again.';

function isDatabaseError(err: Error): boolean {
  return Boolean(err.name && err.name.startsWith('Sequelize'));
}

export function errorHandler(
  err: AppError,
  req: Request,
  res: Response,
  _next: NextFunction
): void {
  const isDbError = isDatabaseError(err);
  const statusCode = isDbError ? 500 : (err.statusCode ?? 500);

  if (statusCode >= 500 || isDbError) {
    console.error(`[Error ${statusCode}] ${req.method} ${req.originalUrl}:`, err);
  }

  const message =
    isDbError || statusCode >= 500
      ? GENERIC_ERROR_MESSAGE
      : err.message || GENERIC_ERROR_MESSAGE;

  res.status(statusCode).json({
    status: 'error',
    message,
    timestamp: new Date().toISOString(),
  });
}
