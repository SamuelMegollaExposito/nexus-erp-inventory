/** Prisma settings suited to short-lived instances behind PgBouncer. */
const POOLED_DEFAULTS = {
  // Transaction pooling cannot rely on named prepared statements.
  pgbouncer: 'true',
  // Many instances may run at once, so each one keeps a small pool.
  connection_limit: '5',
  // Leaves room for a suspended serverless database to wake up.
  connect_timeout: '15',
} as const;

/**
 * @description Adds the Prisma connection parameters required by a
 * transaction-mode pooler. Parameters already present in the URL win.
 * @param databaseUrl - PostgreSQL connection URL.
 * @returns The URL with the missing parameters appended.
 * @throws {TypeError} When the value is not a valid URL.
 */
export function toPooledDatabaseUrl(databaseUrl: string): string {
  const url = new URL(databaseUrl);
  for (const [name, value] of Object.entries(POOLED_DEFAULTS)) {
    if (!url.searchParams.has(name)) url.searchParams.set(name, value);
  }
  return url.toString();
}
