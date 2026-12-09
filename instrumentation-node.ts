/**
 * Mode PGlite (dev tanpa DATABASE_URL): jalankan migrasi otomatis saat server mulai.
 * PGlite tidak boleh dibuka dua proses sekaligus, jadi drizzle-kit tidak bisa dipakai
 * selama dev server jalan. Untuk Postgres sungguhan pakai `npm run db:migrate`.
 *
 * Setelah itu, lanjutkan dokumen yang tertinggal di antrean ingest.
 */
import path from "node:path";
import { migrate } from "drizzle-orm/pglite/migrator";
import { getDb, usingPglite } from "./lib/db";
import { recoverPendingDocuments } from "./lib/rag/queue";

if (usingPglite) {
  await migrate(getDb() as unknown as Parameters<typeof migrate>[0], {
    migrationsFolder: path.join(process.cwd(), "drizzle"),
  });
}

// Jangan tahan start-up server; di serverless tidak ada worker jangka panjang.
if (!process.env.VERCEL) {
  void recoverPendingDocuments().catch((err) => console.error("[ingest] recover gagal", err));
}
