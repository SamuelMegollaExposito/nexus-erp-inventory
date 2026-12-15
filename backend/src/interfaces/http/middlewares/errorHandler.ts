import { Prisma } from '@prisma/client';
import type { ErrorRequestHandler, RequestHandler } from 'express';
import { ZodError } from 'zod';
import { AppError } from '../../../domain/errors';

/** Shape of every error response returned by the API. */
export interface ErrorResponseBody {
  error: {
    code: string;
    message: string;
    details?: unknown;
  };
}

/** Responds `404` for routes that do not exist. */
export const notFoundHandler: RequestHandler = (req, res) => {
  const body: ErrorResponseBody = {
    error: { code: 'ROUTE_NOT_FOUND', message: `Route ${req.method} ${req.path} not found` },
  };
  res.status(404).json(body);
};

/**
 * @description Centralized error handler. Translates domain, validation and
 * persistence errors into a consistent JSON contract and hides internals of
 * unexpected failures.
 * @param logErrors - Whether unexpected errors should be logged to stderr.
 * @returns Express error-handling middleware.
 */
export function createErrorHandler(logErrors = true): ErrorRequestHandler {
  return (err: unknown, _req, res, _next) => {
    const send = (status: number, error: ErrorResponseBody['error']) =>
      res.status(status).json({ error } satisfies ErrorResponseBody);

    if (err instanceof AppError) {
      return send(err.statusCode, { code: err.code, message: err.message, details: err.details });
    }

    if (err instanceof ZodError) {
      return send(400, {
        code: 'VALIDATION_ERROR',
        message: 'Request validation failed',
        details: err.issues.map((issue) => ({
          path: issue.path.join('.'),
          message: issue.message,
        })),
      });
    }

    if (err instanceof Prisma.PrismaClientKnownRequestError) {
      if (err.code === 'P2002') {
        return send(409, {
          code: 'UNIQUE_CONSTRAINT_VIOLATION',
          message: 'A record with the same unique value already exists',
          details: { target: err.meta?.target },
        });
      }
      if (err.code === 'P2025') {
        return send(404, { code: 'NOT_FOUND', message: 'Requested record was not found' });
      }
    }

    if (err instanceof SyntaxError && 'body' in err) {
      return send(400, { code: 'MALFORMED_JSON', message: 'Request body is not valid JSON' });
    }

    if (logErrors) console.error('[unhandled-error]', err);
    return send(500, { code: 'INTERNAL_SERVER_ERROR', message: 'An unexpected error occurred' });
  };
}
