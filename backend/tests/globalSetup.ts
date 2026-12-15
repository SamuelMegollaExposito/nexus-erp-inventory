import { execSync } from 'node:child_process';
import { resolveTestDatabaseUrl } from './helpers/testDatabase';

/**
 * Vitest global setup: applies every migration to the dedicated test database
 * once before any suite runs.
 */
export default function setup(): void {
  execSync('npx prisma migrate deploy', {
    stdio: 'pipe',
    env: { ...process.env, DATABASE_URL: resolveTestDatabaseUrl() },
  });
}
