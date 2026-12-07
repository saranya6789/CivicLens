import { pool } from './index.ts';

const REQUIRED_TABLES = [
  'users',
  'reports',
  'report_photos',
  'status_history',
  'report_confirmations',
] as const;

export async function ensureSchemaReady(): Promise<void> {
  const client = await pool.connect();
  try {
    const existingRes = await client.query<{
      tablename: string;
      is_owner: boolean;
      rowsecurity: boolean;
    }>(
      `
      SELECT
        tablename,
        (tableowner = current_user) AS is_owner,
        rowsecurity
      FROM pg_tables
      WHERE schemaname = 'public'
        AND tablename = ANY($1::text[]);
      `,
      [REQUIRED_TABLES]
    );

    const existingMap = new Map(
      existingRes.rows.map((r) => [r.tablename, r])
    );

    const userUidColRes = await client.query<{ column_name: string }>(
      `
      SELECT column_name
      FROM information_schema.columns
      WHERE table_schema = 'public'
        AND table_name = 'reports'
        AND column_name = 'user_uid'
      LIMIT 1;
      `
    );
    const hasUserUidCol = userUidColRes.rows.length > 0;
    const allTablesExist = REQUIRED_TABLES.every((t) => existingMap.has(t));

    const privRes = await client.query<{ can_create: boolean }>(
      `SELECT has_schema_privilege(current_user, 'public', 'CREATE') AS can_create;`
    );
    const canCreateInPublic = Boolean(privRes.rows[0]?.can_create);

    // If all tables already exist and runtime user is least-privilege (no CREATE DDL rights), skip DDL
    if (allTablesExist && hasUserUidCol && !canCreateInPublic) {
      return;
    }

    if (!allTablesExist || !hasUserUidCol) {
      if (!canCreateInPublic) {
        throw new Error(
          'Database schema is incomplete and current SQL user lacks CREATE privilege on schema public.'
        );
      }

      await client.query(`
        CREATE TABLE IF NOT EXISTS public.users (
          id serial PRIMARY KEY,
          uid text NOT NULL UNIQUE,
          email text NOT NULL,
          display_name text NOT NULL,
          neighborhood text NOT NULL DEFAULT '',
          role text NOT NULL DEFAULT 'community',
          created_at timestamp NOT NULL DEFAULT now()
        );
      `);

      await client.query(`
        CREATE TABLE IF NOT EXISTS public.reports (
          id serial PRIMARY KEY,
          code text NOT NULL UNIQUE,
          user_id integer REFERENCES public.users(id) ON DELETE SET NULL,
          user_uid text,
          reporter_name text NOT NULL,
          title text NOT NULL,
          category text NOT NULL,
          location text NOT NULL,
          description text NOT NULL,
          status text NOT NULL DEFAULT 'Reported',
          priority text NOT NULL DEFAULT 'Normal',
          photo_url text,
          admin_notes text,
          confirmations_count integer NOT NULL DEFAULT 0,
          created_at timestamp NOT NULL DEFAULT now(),
          updated_at timestamp NOT NULL DEFAULT now()
        );
      `);

      if (!hasUserUidCol) {
        await client.query(`
          ALTER TABLE public.reports
          ADD COLUMN IF NOT EXISTS user_uid text;
        `);
      }

      await client.query(`
        CREATE TABLE IF NOT EXISTS public.report_photos (
          id serial PRIMARY KEY,
          report_id integer NOT NULL UNIQUE REFERENCES public.reports(id) ON DELETE CASCADE,
          mime_type text NOT NULL,
          data_base64 text NOT NULL,
          created_at timestamp NOT NULL DEFAULT now()
        );
      `);

      await client.query(`
        CREATE TABLE IF NOT EXISTS public.status_history (
          id serial PRIMARY KEY,
          report_id integer NOT NULL REFERENCES public.reports(id) ON DELETE CASCADE,
          status text NOT NULL,
          note text,
          changed_by_name text NOT NULL,
          changed_by_uid text,
          created_at timestamp NOT NULL DEFAULT now()
        );
      `);

      await client.query(`
        CREATE TABLE IF NOT EXISTS public.report_confirmations (
          id serial PRIMARY KEY,
          report_id integer NOT NULL REFERENCES public.reports(id) ON DELETE CASCADE,
          user_uid text NOT NULL,
          created_at timestamp NOT NULL DEFAULT now()
        );
      `);

      await client.query(`
        CREATE UNIQUE INDEX IF NOT EXISTS report_confirmations_report_user_idx
        ON public.report_confirmations (report_id, user_uid);
      `);
    }

    // Backfill user_uid safely on any pre-existing report rows without deleting data
    await client.query(`
      UPDATE public.reports r
      SET user_uid = u.uid
      FROM public.users u
      WHERE r.user_id = u.id AND r.user_uid IS NULL;
    `);

    // Enable Row Level Security only on tables owned by current_user (e.g. Supabase postgres role)
    const refreshedTables = await client.query<{
      tablename: string;
      is_owner: boolean;
      rowsecurity: boolean;
    }>(
      `
      SELECT
        tablename,
        (tableowner = current_user) AS is_owner,
        rowsecurity
      FROM pg_tables
      WHERE schemaname = 'public'
        AND tablename = ANY($1::text[]);
      `,
      [REQUIRED_TABLES]
    );

    for (const row of refreshedTables.rows) {
      if (row.is_owner && !row.rowsecurity) {
        await client.query(
          `ALTER TABLE public.${row.tablename} ENABLE ROW LEVEL SECURITY;`
        );
      }
    }
  } finally {
    client.release();
  }
}

export async function verifyDatabaseConnection(): Promise<boolean> {
  const result = await pool.query('SELECT 1 AS ok');
  return result.rows[0]?.ok === 1;
}
