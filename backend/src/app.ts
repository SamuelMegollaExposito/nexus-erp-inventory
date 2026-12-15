import cors from 'cors';
import express, { type Express } from 'express';
import helmet from 'helmet';
import type { Container } from './container';
import { createErrorHandler, notFoundHandler } from './interfaces/http/middlewares/errorHandler';
import { requestLogger } from './interfaces/http/middlewares/requestLogger';
import { buildApiRouter } from './interfaces/http/routes';

/**
 * @description Creates the Express application. Kept free of side effects
 * (no `listen`) so integration tests can mount it with Supertest.
 * @param container - Composition root.
 * @returns Configured Express app.
 */
export function createApp(container: Container): Express {
  const app = express();
  const isTest = container.env.NODE_ENV === 'test';

  app.disable('x-powered-by');
  app.set('trust proxy', 1);
  app.use(helmet());
  app.use(
    cors({
      origin: container.env.CORS_ORIGIN.split(',').map((origin) => origin.trim()),
      exposedHeaders: ['Content-Disposition'],
    }),
  );
  app.use(express.json({ limit: '1mb' }));
  if (!isTest) app.use(requestLogger);

  app.use('/api/v1', buildApiRouter(container));
  app.use(notFoundHandler);
  app.use(createErrorHandler(!isTest));

  return app;
}
