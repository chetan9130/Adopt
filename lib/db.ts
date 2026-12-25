import { readFile, mkdir } from "node:fs/promises";
import path from "node:path";
import { PGlite } from "@electric-sql/pglite";
import { Pool } from "pg";
export class DatabaseConfigError extends Error {
  status = 503;
  constructor(message: string) {
    super(message);
    this.name = "DatabaseConfigError";
  }
}
export const hosted = Boolean(process.env.DATABASE_URL);
export const demoDir = () =>
  path.resolve(
    process.env.DEMO_DIR ||
      (process.env.VERCEL ? "/tmp/adopt-demo" : ".adopt-demo"),
  );
export const demoEnabled = () =>
  !hosted &&
  (process.env.NODE_ENV !== "production" ||
    process.env.ALLOW_LOCAL_DEMO === "true");
type Rows = { rows: any[] };
export type DB = { query: (sql: string, args?: any[]) => Promise<Rows> };
const cache = globalThis as typeof globalThis & {
  adoptLocal?: Promise<PGlite>;
  adoptCatalog?: Promise<PGlite>;
  adoptPool?: Pool;
};
async function local() {
  if (!demoEnabled())
    throw new DatabaseConfigError(
      "Database is not configured. Set DATABASE_URL for hosted PostgreSQL or ALLOW_LOCAL_DEMO=true for local preview.",
    );
  if (!cache.adoptLocal)
    cache.adoptLocal = (async () => {
      let db: PGlite;
      if (process.env.VERCEL && !process.env.DEMO_DIR) {
        db = new PGlite();
      } else {
        const dir = demoDir();
        await mkdir(dir, { recursive: true });
        db = new PGlite(dir);
      }
      if (
        !(await db.query("select 1 from pg_namespace where nspname='adoption'"))
          .rows.length
      ) {
        await db.transaction(async (tx) => {
          for (const file of [
            "supabase/migrations/001_platform.sql",
            "supabase/seed.sql",
          ])
            await tx.exec(await readFile(path.join(process.cwd(), file), "utf8"));
        });
      }
      return db;
    })();
  if (!cache.adoptCatalog)
    cache.adoptCatalog = (async () => {
      const db = await cache.adoptLocal!;
      await db.transaction(async (tx) => {
        const schema = await tx.query<{ existing: string | null }>(
          "select to_regclass('adoption.stories')::text existing",
        );
        if (!schema.rows[0].existing) {
          for (const file of [
            "supabase/migrations/003_catalog.sql",
            "supabase/seed_content.sql",
          ])
            await tx.exec(await readFile(path.join(process.cwd(), file), "utf8"));
        }
        const full = await tx.query<{ existing: string | null }>(
          "select to_regclass('adoption.site_settings')::text existing",
        );
        if (!full.rows[0].existing) {
          await tx.exec(
            await readFile(
              path.join(
                process.cwd(),
                "supabase/migrations/004_full_platform.sql",
              ),
              "utf8",
            ),
          );
        }
        const signoff = await tx.query<{ exists: boolean }>(
          "select exists(select 1 from information_schema.columns where table_schema='adoption' and table_name='accounts' and column_name='search_alerts') as exists",
        );
        if (!signoff.rows[0]?.exists) {
          await tx.exec(
            await readFile(
              path.join(
                process.cwd(),
                "supabase/migrations/005_signoff_fixes.sql",
              ),
              "utf8",
            ),
          );
        }
        const reviewFixes = await tx.query<{ exists: boolean }>(
          "select exists(select 1 from information_schema.columns where table_schema='adoption' and table_name='pets' and column_name='archived_from') as exists",
        );
        if (!reviewFixes.rows[0]?.exists) {
          await tx.exec(
            await readFile(
              path.join(
                process.cwd(),
                "supabase/migrations/006_review_fixes.sql",
              ),
              "utf8",
            ),
          );
        }
        const workflowSync = await tx.query<{ exists: boolean }>(
          "select exists(select 1 from information_schema.columns where table_schema='adoption' and table_name='applications' and column_name='applicant_details') as exists",
        );
        if (!workflowSync.rows[0]?.exists) {
          await tx.exec(
            await readFile(
              path.join(
                process.cwd(),
                "supabase/migrations/007_adoption_workflow_sync.sql",
              ),
              "utf8",
            ),
          );
        }
        const donationsTbl = await tx.query<{ existing: string | null }>(
          "select to_regclass('adoption.donations')::text existing",
        );
        if (!donationsTbl.rows[0]?.existing) {
          await tx.exec(
            await readFile(
              path.join(
                process.cwd(),
                "supabase/migrations/008_donations.sql",
              ),
              "utf8",
            ),
          );
        }
        const community = await tx.query<{ existing: string | null }>(
          "select to_regclass('adoption.conversations')::text existing",
        );
        if (!community.rows[0]?.existing) {
          for (const file of [
            "supabase/migrations/009_community.sql",
            "supabase/seed_community.sql",
          ])
            await tx.exec(await readFile(path.join(process.cwd(), file), "utf8"));
        }
        const sessionsTbl = await tx.query<{ existing: string | null }>(
          "select to_regclass('adoption.user_sessions')::text existing",
        );
        if (!sessionsTbl.rows[0]?.existing) {
          await tx.exec(
            await readFile(
              path.join(
                process.cwd(),
                "supabase/migrations/010_user_sessions.sql",
              ),
              "utf8",
            ),
          );
        }
      });
      return db;
    })().catch((error) => {
      cache.adoptCatalog = undefined;
      throw error;
    });
  return cache.adoptCatalog;
}
export async function transaction<T>(run: (db: DB) => Promise<T>): Promise<T> {
  if (!hosted) return (await local()).transaction((tx) => run(tx));
  const pool = (cache.adoptPool ??= new Pool({
    connectionString: process.env.DATABASE_URL,
    max: 5,
    // Queries issued together share one network round trip, and connections stay open
    // between visits. Both matter when the database is in another region.
    pipeline: true,
    keepAlive: true,
    idleTimeoutMillis: 600_000,
    // node-postgres connects in plaintext unless told otherwise. Supabase signs its
    // certificates with a private CA; set DATABASE_CA_CERT to verify the chain as well.
    ...(/\.supabase\.(co|com)[:/]/.test(process.env.DATABASE_URL || "")
      ? {
          ssl: process.env.DATABASE_CA_CERT
            ? { ca: process.env.DATABASE_CA_CERT.replace(/\\n/g, "\n") }
            : { rejectUnauthorized: false },
        }
      : {}),
  } as any).on("error", (e) =>
    // Without a listener, a dropped idle connection would stop the server.
    console.error("Idle database connection closed", e.message),
  ));
  const c = await pool.connect();
  let broken: Error | undefined;
  try {
    const begun = c.query("begin");
    begun.catch(() => {}); // Reported by the await below.
    const result = await run(c);
    await begun;
    await c.query("commit");
    return result;
  } catch (e) {
    await c.query("rollback").catch((x) => (broken = x));
    throw e;
  } finally {
    elevated.delete(c);
    c.release(broken);
  }
}
export async function scoped(db: DB, id: string) {
  await Promise.all([
    db.query("set local search_path=adoption,public"),
    db.query("select set_config('adoption.actor',$1,true)", [id]),
    db.query("set local role adoption_api"),
  ]);
}
const elevated = new WeakSet<object>();
/**
 * Leaves row-level security for the rest of this transaction. Callers must first confirm
 * that the person is an administrator.
 */
export async function elevate(db: DB) {
  elevated.add(db);
  await db.query("reset role");
}
/** One query outside row-level security, in a single round trip. */
export async function privilegedQuery(db: DB, sql: string, args: any[] = []) {
  if (elevated.has(db)) return db.query(sql, args);
  const [, result] = await Promise.all([
    db.query("reset role"),
    db.query(sql, args),
    db.query("set local role adoption_api"),
  ]);
  return result;
}
export async function privileged<T>(db: DB, run: () => Promise<T>) {
  if (elevated.has(db)) return run();
  await db.query("reset role");
  const result = await run();
  await db.query("set local role adoption_api");
  return result;
}
export const one = async (db: DB, s: string, a: any[] = []) =>
  (await db.query(s, a)).rows[0];
