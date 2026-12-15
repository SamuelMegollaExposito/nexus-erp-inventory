import type { AuthenticatedUser } from '../../domain/entities';

declare global {
  namespace Express {
    interface Request {
      /** Identity resolved by the authentication middleware. */
      user?: AuthenticatedUser;
    }
  }
}

export {};
