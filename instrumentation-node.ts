/**
 * Mode PGlite (dev tanpa DATABASE_URL): jalankan migrasi otomatis saat server mulai.
 * PGlite tidak boleh dibuka dua proses sekaligus, jadi drizzle-kit tidak bisa dipakai
 * selama dev server jalan. Untuk Postgres sungguhan pakai `npm run db:migrate`.
 */
import path from "node:path";
import { migrate } from "drizzle-orm/pglite/migrator";
import { getDb, usingPglite } from "./lib/db";

if (usingPglite) {
  await migrate(getDb() as unknown as Parameters<typeof migrate>[0], {
    migrationsFolder: path.join(process.cwd(), "drizzle"),
  });
}
