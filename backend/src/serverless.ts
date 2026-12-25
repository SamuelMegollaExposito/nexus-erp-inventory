import { createApp } from './app';
import { loadEnv } from './config/env';
import { createContainer } from './container';
import { createPrismaClient } from './infrastructure/database/prisma';
import { toPooledDatabaseUrl } from './infrastructure/database/pooledUrl';

/**
 * Serverless entry point (Vercel). The Express app is created once per
 * function instance and reused by every request that instance serves; Prisma
 * connects lazily on the first query.
 */
const env = loadEnv();
const prisma = createPrismaClient(toPooledDatabaseUrl(env.DATABASE_URL));

export default createApp(createContainer(env, prisma));
