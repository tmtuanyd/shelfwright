import "server-only";
import path from "node:path";
import type { ExtractTablesWithRelations } from "drizzle-orm";
import type { PgDatabase, PgQueryResultHKT } from "drizzle-orm/pg-core";
import * as schema from "./schema";

export type Database = PgDatabase<PgQueryResultHKT, typeof schema, ExtractTablesWithRelations<typeof schema>>;

const MIGRATIONS = path.join(process.cwd(), "drizzle");

/** A real Postgres server. Migrations are a deployment step: `npm run db:migrate`. */
export async function connectPostgres(url: string): Promise<Database> {
  const [{ drizzle }, { Pool }] = await Promise.all([import("drizzle-orm/node-postgres"), import("pg")]);
  const pool = new Pool({ connectionString: url, max: 5, connectionTimeoutMillis: 3_000, statement_timeout: 5_000 });
  // Without a listener, an idle connection dropped by the server would stop the process.
  pool.on("error", (error) => console.error(JSON.stringify({ level: "error", event: "db_pool_error", message: error.message })));
  return drizzle(pool, { schema });
}

/**
 * Postgres compiled to WebAssembly, in this process's memory. It runs the same SQL and enforces
 * the same constraints as the server, and forgets everything when the process ends.
 */
export async function openTemporaryDatabase(): Promise<Database> {
  const [{ drizzle }, { migrate }, { PGlite }] = await Promise.all([
    import("drizzle-orm/pglite"),
    import("drizzle-orm/pglite/migrator"),
    import("@electric-sql/pglite"),
  ]);
  const database = drizzle(new PGlite(), { schema });
  await migrate(database, { migrationsFolder: MIGRATIONS });
  return database;
}
