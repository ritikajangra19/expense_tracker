import "server-only";
import { neon } from "@neondatabase/serverless";

type Query = <T>(text: string, params?: unknown[]) => Promise<T[]>;

// Kept on globalThis so development reloads reuse one connection.
const store = globalThis as unknown as { dbQuery?: Promise<Query> };

async function connect(): Promise<Query> {
  // LOCAL_DB=1 (development only) forces the local database, so tests never touch Neon.
  const forceLocal = process.env.NODE_ENV !== "production" && process.env.LOCAL_DB === "1";
  const url = forceLocal ? undefined : process.env.DATABASE_URL;
  if (url) {
    const sql = neon(url);
    return async <T>(text: string, params: unknown[] = []) => (await sql.query(text, params)) as T[];
  }
  if (process.env.NODE_ENV === "production") {
    throw new Error("DATABASE_URL is not set.");
  }
  // Development without Neon: a small Postgres stored in the .pglite folder.
  const { PGlite } = await import("@electric-sql/pglite");
  const { readFile } = await import("node:fs/promises");
  // PGLITE_DIR lets the tests use a throwaway in-memory database ("memory://").
  const db = new PGlite(process.env.PGLITE_DIR || "./.pglite");
  await db.exec(await readFile("db/schema.sql", "utf8"));
  return async <T>(text: string, params: unknown[] = []) => (await db.query<T>(text, params)).rows;
}

export const query: Query = async <T>(text: string, params?: unknown[]) => {
  store.dbQuery ??= connect().catch((error) => {
    store.dbQuery = undefined;
    throw error;
  });
  return (await store.dbQuery)<T>(text, params);
};
