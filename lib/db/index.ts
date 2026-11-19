import "server-only";
import path from "node:path";
import type { PgDatabase, PgQueryResultHKT } from "drizzle-orm/pg-core";
import * as schema from "./schema";

/**
 * Koneksi database.
 * - DATABASE_URL diisi  → Postgres sungguhan (Supabase/Neon/lokal) via node-postgres.
 * - DATABASE_URL kosong → PGlite (Postgres embedded) di folder .data/pglite, untuk dev tanpa setup.
 *
 * Instance disimpan di globalThis supaya HMR dan bundle berbeda (instrumentation vs route)
 * memakai satu koneksi yang sama. Dibuat malas (lazy) agar `next build` tidak membuka DB.
 */

export type DB = PgDatabase<PgQueryResultHKT, typeof schema>;

type Holder = { db?: DB; kind?: "postgres" | "pglite" };
const g = globalThis as typeof globalThis & { __studymateDb?: Holder };
const holder: Holder = (g.__studymateDb ??= {});

// PGLITE_DIR dipakai tes end-to-end agar tidak menyentuh database dev.
export const pgliteDir = process.env.PGLITE_DIR
  ? path.resolve(process.env.PGLITE_DIR)
  : path.join(process.cwd(), ".data", "pglite");
export const usingPglite = !process.env.DATABASE_URL;

function create(): DB {
  const url = process.env.DATABASE_URL;
  if (url) {
    /* eslint-disable @typescript-eslint/no-require-imports -- dimuat sesuai kebutuhan agar driver lain tidak ikut dibundel */
    const { Pool } = require("pg") as typeof import("pg");
    const { drizzle } = require("drizzle-orm/node-postgres") as typeof import("drizzle-orm/node-postgres");
    holder.kind = "postgres";
    return drizzle(new Pool({ connectionString: url, max: 10 }), { schema }) as unknown as DB;
  }
  const { PGlite } = require("@electric-sql/pglite") as typeof import("@electric-sql/pglite");
  const { vector } = require("@electric-sql/pglite-pgvector") as typeof import("@electric-sql/pglite-pgvector");
  const { drizzle } = require("drizzle-orm/pglite") as typeof import("drizzle-orm/pglite");
  const fs = require("node:fs") as typeof import("node:fs");
  /* eslint-enable @typescript-eslint/no-require-imports */
  // PGlite hanya membuat folder terakhir, bukan induknya (.data).
  fs.mkdirSync(path.dirname(pgliteDir), { recursive: true });
  holder.kind = "pglite";
  return drizzle(new PGlite(pgliteDir, { extensions: { vector } }), { schema }) as unknown as DB;
}

export function getDb(): DB {
  return (holder.db ??= create());
}

/** Proxy malas: `db.select()...` membuat koneksi saat pertama dipakai. */
export const db = new Proxy({} as DB, {
  get(_target, prop) {
    const real = getDb();
    const value = Reflect.get(real, prop, real);
    return typeof value === "function" ? value.bind(real) : value;
  },
});

export { schema };
