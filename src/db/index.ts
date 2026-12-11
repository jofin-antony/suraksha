import { drizzle } from 'drizzle-orm/node-postgres';
import { Pool } from 'pg';
import * as schema from './schema.ts';

declare global {
  var _postgresPool: Pool | undefined;
}

export const createPool = () => {
  if (!global._postgresPool) {
    global._postgresPool = new Pool({
      host: process.env['SQL_HOST'],
      user: process.env['SQL_USER'],
      password: process.env['SQL_PASSWORD'],
      database: process.env['SQL_DB_NAME'],
      max: 5,
      idleTimeoutMillis: 15000,
      connectionTimeoutMillis: 15000,
      allowExitOnIdle: true,
    });

    global._postgresPool.on('error', (err) => {
      const message = err instanceof Error ? err.message : String(err);
      if (message.includes('Connection terminated')) {
        console.warn('Idle SQL pool client closed by proxy and will be recycled on next query.');
        return;
      }
      console.warn('SQL pool client warning:', message);
    });
  }
  return global._postgresPool;
};

const pool = createPool();
export const db = drizzle(pool, { schema });
