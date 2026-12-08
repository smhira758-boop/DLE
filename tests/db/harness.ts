/**
 * In-process Postgres (PGlite) harness that mirrors the parts of Supabase the
 * migrations depend on: the anon/authenticated roles, auth.users + auth.uid(),
 * and storage.buckets/objects + storage.foldername(). The real migration files
 * are applied unchanged, and queries run as the client roles with JWT claims set,
 * so Row Level Security is genuinely enforced.
 */
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { PGlite } from "@electric-sql/pglite";
import { pg_trgm } from "@electric-sql/pglite/contrib/pg_trgm";
import { pgcrypto } from "@electric-sql/pglite/contrib/pgcrypto";

const SUPABASE_STUBS = readFileSync(join(process.cwd(), "tests", "db", "supabase-stubs.sql"), "utf8");

export type Db = Awaited<ReturnType<typeof createDb>>;

export async function createDb(options: { bundle?: boolean } = {}) {
  const pg = new PGlite({ extensions: { pg_trgm, pgcrypto } });
  await pg.exec(SUPABASE_STUBS);

  if (options.bundle) {
    // Apply supabase/setup/1-schema.sql as one script, the way the SQL editor runs it.
    await pg.exec(readFileSync(join(process.cwd(), "supabase", "setup", "1-schema.sql"), "utf8"));
  }
  const dir = join(process.cwd(), "supabase", "migrations");
  for (const file of options.bundle ? [] : readdirSync(dir).filter((f) => f.endsWith(".sql")).sort()) {
    try {
      await pg.exec(readFileSync(join(dir, file), "utf8"));
    } catch (error) {
      throw new Error(`Migration ${file} failed: ${(error as Error).message}`);
    }
  }

  async function as<T = Record<string, unknown>>(
    userId: string | null,
    sql: string,
    params: unknown[] = [],
  ): Promise<T[]> {
    const role = userId ? "authenticated" : "anon";
    // Like Supabase Auth, the JWT carries app_metadata from auth.users (service-role writable only).
    const appMeta = userId
      ? ((await pg.query<{ m: Record<string, unknown> }>(`select raw_app_meta_data as m from auth.users where id = $1`, [userId]))
          .rows[0]?.m ?? {})
      : {};
    const claims = JSON.stringify(userId ? { sub: userId, role, app_metadata: appMeta } : { role });
    await pg.query(`select set_config('request.jwt.claims', $1, false)`, [claims]);
    await pg.exec(`set role ${role}`);
    try {
      const result = await pg.query<T>(sql, params);
      return result.rows;
    } finally {
      await pg.exec(`reset role`);
      await pg.query(`select set_config('request.jwt.claims', '', false)`);
    }
  }

  /** Runs as the database owner (equivalent to the SQL editor / service role). */
  async function admin<T = Record<string, unknown>>(sql: string, params: unknown[] = []) {
    const result = await pg.query<T>(sql, params);
    return result.rows;
  }

  async function createUser(email: string, meta: Record<string, unknown> = {}) {
    const rows = await admin<{ id: string }>(
      `insert into auth.users (email, raw_user_meta_data) values ($1, $2) returning id`,
      [email, JSON.stringify(meta)],
    );
    return rows[0].id;
  }

  /** What an operator does in the SQL editor to make someone an administrator. */
  async function grantAdmin(userId: string) {
    await admin(`update auth.users set raw_app_meta_data = raw_app_meta_data || '{"role":"admin"}' where id = $1`, [userId]);
  }

  /** Runs as the service role (what the payment webhook uses): bypasses RLS, needs explicit grants. */
  async function asService<T = Record<string, unknown>>(sql: string, params: unknown[] = []) {
    await pg.exec(`set role service_role`);
    try {
      return (await pg.query<T>(sql, params)).rows;
    } finally {
      await pg.exec(`reset role`);
    }
  }

  return { pg, as, admin, asService, createUser, grantAdmin };
}
