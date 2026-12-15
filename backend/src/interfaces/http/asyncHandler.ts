import type { NextFunction, Request, RequestHandler, Response } from 'express';

/** Async Express handler signature. */
export type AsyncRequestHandler = (
  req: Request,
  res: Response,
  next: NextFunction,
) => Promise<void>;

/**
 * @description Wraps an async handler so rejected promises reach the
 * centralized error handler (Express 4 does not do this natively).
 * @param handler - Async route handler.
 * @returns A standard Express handler.
 */
export function asyncHandler(handler: AsyncRequestHandler): RequestHandler {
  return (req, res, next) => {
    handler(req, res, next).catch(next);
  };
}
