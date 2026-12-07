import { defineConfig } from 'drizzle-kit';
import * as dotenv from 'dotenv';

dotenv.config();

const dbHost = process.env.SUPABASE_DB_HOST?.trim() || process.env.SQL_HOST?.trim();
const rawPort = (process.env.SUPABASE_DB_PORT || process.env.SQL_PORT)?.trim();
const parsedPort = rawPort ? Number(rawPort) : 5432;
const dbPort =
  Number.isInteger(parsedPort) && parsedPort >= 1 && parsedPort <= 65535
    ? parsedPort
    : 5432;
const dbName = process.env.SUPABASE_DB_NAME?.trim() || process.env.SQL_DB_NAME?.trim();
const user = (
  process.env.SUPABASE_DB_USER ||
  process.env.SQL_ADMIN_USER ||
  process.env.SQL_USER
)?.trim();
const password =
  process.env.SUPABASE_DB_PASSWORD ||
  process.env.SQL_ADMIN_PASSWORD ||
  process.env.SQL_PASSWORD;

if (!dbHost) {
  throw new Error('SUPABASE_DB_HOST (or fallback SQL_HOST) must be set in environment variables.');
}
if (!dbName) {
  throw new Error('SUPABASE_DB_NAME (or fallback SQL_DB_NAME) must be set in environment variables.');
}
if (!user) {
  throw new Error('SUPABASE_DB_USER (or fallback SQL_USER) must be set in environment variables.');
}
if (!password) {
  throw new Error('SUPABASE_DB_PASSWORD (or fallback SQL_PASSWORD) must be set in environment variables.');
}

const sslFlag = (process.env.SUPABASE_DB_SSL || process.env.SQL_SSL)?.trim().toLowerCase();
const useSsl =
  sslFlag === 'false'
    ? false
    : sslFlag === 'true' ||
      (!dbHost.startsWith('/') &&
        dbHost !== 'localhost' &&
        dbHost !== '127.0.0.1');

export default defineConfig({
  schema: './src/db/schema.ts',
  out: './drizzle',
  dialect: 'postgresql',
  schemaFilter: ['public'],
  dbCredentials: {
    host: dbHost,
    port: dbPort,
    user,
    password,
    database: dbName,
    ssl: useSsl ? { rejectUnauthorized: false } : false,
  },
  verbose: true,
});
