import { createHash, timingSafeEqual } from 'node:crypto';
import type { RequestHandler } from 'express';
import { UnauthorizedError } from '../../../domain/errors';

const digest = (value: string): Buffer => createHash('sha256').update(value).digest();

/**
 * @description Builds a middleware for scheduler-only endpoints. Requires
 * `Authorization: Bearer <secret>` and compares it in constant time.
 * @param secret - Secret shared with the scheduler.
 * @returns Express middleware rejecting any other caller with `401`.
 */
export function requireCronSecret(secret: string): RequestHandler {
  const expected = digest(`Bearer ${secret}`);
  return (req, _res, next) => {
    const authorized = timingSafeEqual(digest(req.headers.authorization ?? ''), expected);
    next(authorized ? undefined : new UnauthorizedError('Invalid scheduler credentials'));
  };
}
