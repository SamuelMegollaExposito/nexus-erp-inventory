import { describe, expect, it } from 'vitest';
import { toPooledDatabaseUrl } from '../../src/infrastructure/database/pooledUrl';

describe('toPooledDatabaseUrl', () => {
  it('adds the pooler parameters and keeps credentials and existing options', () => {
    const url = new URL(
      toPooledDatabaseUrl('postgresql://user:p%40ss@db-pooler.example/erp?sslmode=require'),
    );

    expect(url.password).toBe('p%40ss');
    expect(Object.fromEntries(url.searchParams)).toEqual({
      sslmode: 'require',
      pgbouncer: 'true',
      connection_limit: '5',
      connect_timeout: '15',
    });
  });

  it('does not override explicit settings', () => {
    const url = new URL(toPooledDatabaseUrl('postgresql://u:p@host/erp?connection_limit=1'));

    expect(url.searchParams.getAll('connection_limit')).toEqual(['1']);
  });
});
