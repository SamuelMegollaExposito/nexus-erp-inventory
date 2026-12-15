import type { NextFunction, Request, RequestHandler, Response } from 'express';
import type { TokenService } from '../../../application/ports/security';
import type { AuthenticatedUser, Role } from '../../../domain/entities';
import { ForbiddenError, UnauthorizedError } from '../../../domain/errors';

/**
 * @description Builds a middleware that requires a valid `Bearer` token and
 * attaches the resolved identity to `req.user`.
 * @param tokens - Token verifier.
 * @returns Express middleware.
 */
export function authenticate(tokens: TokenService): RequestHandler {
  return (req: Request, _res: Response, next: NextFunction) => {
    const header = req.headers.authorization;
    if (!header?.startsWith('Bearer ')) {
      next(new UnauthorizedError('Missing bearer token'));
      return;
    }
    try {
      const payload = tokens.verify(header.slice('Bearer '.length).trim());
      req.user = {
        id: payload.sub,
        email: payload.email,
        fullName: payload.fullName,
        role: payload.role,
      };
      next();
    } catch (error) {
      next(error);
    }
  };
}

/**
 * @description Role-based access control guard. Must run after {@link authenticate}.
 * @param allowed - Roles permitted to access the route.
 * @returns Express middleware rejecting other roles with `403`.
 */
export function authorize(...allowed: Role[]): RequestHandler {
  return (req: Request, _res: Response, next: NextFunction) => {
    if (!req.user) {
      next(new UnauthorizedError('Authentication required'));
      return;
    }
    if (!allowed.includes(req.user.role)) {
      next(
        new ForbiddenError(`Role '${req.user.role}' is not allowed to perform this action`, {
          requiredRoles: allowed,
        }),
      );
      return;
    }
    next();
  };
}

/**
 * @description Returns the authenticated user or fails loudly; use in
 * controllers mounted behind {@link authenticate}.
 * @param req - Express request.
 * @returns The authenticated identity.
 * @throws {UnauthorizedError} When the request is anonymous.
 */
export function currentUser(req: Request): AuthenticatedUser {
  if (!req.user) throw new UnauthorizedError('Authentication required');
  return req.user;
}
