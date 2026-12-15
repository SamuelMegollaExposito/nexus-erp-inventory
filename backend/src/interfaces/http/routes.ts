import { Router } from 'express';
import type { Container } from '../../container';
import { asyncHandler } from './asyncHandler';
import { AuthController } from './controllers/AuthController';
import { authenticate } from './middlewares/auth';

/**
 * @description Builds the versioned API router (`/api/v1`).
 * @param container - Composition root with every service instance.
 * @returns Configured Express router.
 */
export function buildApiRouter(container: Container): Router {
  const router = Router();
  const requireAuth = authenticate(container.tokenService);

  const auth = new AuthController(container.authService);

  router.get('/health', (_req, res) => {
    res.json({ status: 'ok', uptimeSeconds: Math.round(process.uptime()) });
  });

  // Authentication
  router.post('/auth/login', asyncHandler(auth.login));
  router.get('/auth/me', requireAuth, asyncHandler(auth.me));

  return router;
}
