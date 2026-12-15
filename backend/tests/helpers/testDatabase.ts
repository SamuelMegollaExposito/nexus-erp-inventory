import 'dotenv/config';

/**
 * @description Resolves the connection string of the isolated test database.
 * Never falls back to `DATABASE_URL` to avoid wiping development data.
 * @returns PostgreSQL URL for the test database.
 */
export function resolveTestDatabaseUrl(): string {
  return (
    process.env.TEST_DATABASE_URL ??
    'postgresql://nexus:nexus@localhost:5433/nexus_erp_test?schema=public'
  );
}
