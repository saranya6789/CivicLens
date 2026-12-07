import 'dotenv/config';
import { drizzle } from 'drizzle-orm/node-postgres';
import { Pool } from 'pg';
import * as schema from './schema.ts';

declare global {
  var _postgresPool: Pool | undefined;
}

function resolveSslConfig(host: string | undefined) {
  const sslFlag = (process.env.SUPABASE_DB_SSL || process.env.SQL_SSL)?.trim().toLowerCase();
  if (sslFlag === 'false') {
    return false;
  }
  if (sslFlag === 'true') {
    return { rejectUnauthorized: false };
  }
  if (!host || host.startsWith('/') || host === 'localhost' || host === '127.0.0.1') {
    return false;
  }
  return { rejectUnauthorized: false };
}

function parsePort(rawPort: string | undefined): number {
  if (!rawPort) {
    return 5432;
  }
  const parsed = Number(rawPort.trim());
  return Number.isInteger(parsed) && parsed >= 1 && parsed <= 65535 ? parsed : 5432;
}

export const createPool = () => {
  if (!global._postgresPool) {
    const host = process.env.SUPABASE_DB_HOST?.trim() || process.env.SQL_HOST?.trim();
    const port = parsePort(process.env.SUPABASE_DB_PORT || process.env.SQL_PORT);
    const user = process.env.SUPABASE_DB_USER?.trim() || process.env.SQL_USER?.trim();
    const password = process.env.SUPABASE_DB_PASSWORD || process.env.SQL_PASSWORD;
    const database =
      process.env.SUPABASE_DB_NAME?.trim() ||
      process.env.SQL_DB_NAME?.trim() ||
      'postgres';

    global._postgresPool = new Pool({
      host,
      port,
      user,
      password,
      database,
      ssl: resolveSslConfig(host),
      max: 10,
      idleTimeoutMillis: 30000,
      connectionTimeoutMillis: 15000,
    });

    global._postgresPool.on('error', (err) => {
      console.error('Unexpected error on idle SQL pool client:', err);
    });
  }
  return global._postgresPool;
};

export const pool = createPool();

export const db = drizzle(pool, { schema });
