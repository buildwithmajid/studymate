/**
 * Evaluasi retrieval: `npm run eval`.
 * Memuat test/fixtures/graf-50hlm.pdf ke Postgres in-memory (PGlite + pgvector), menjalankan
 * setiap pertanyaan di eval/questions.jsonl lewat `retrieve()`, dan mengukur:
 *   - recall@k: proporsi pertanyaan yang setidaknya satu chunk top-k memuat halaman jawaban
 *   - MRR: rata-rata 1/peringkat chunk benar pertama
 * Tanpa EMBEDDING_PROVIDER yang diisi di environment, hanya full-text search yang diuji.
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import { PGlite } from "@electric-sql/pglite";
import { vector } from "@electric-sql/pglite-pgvector";
import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";
import { afterAll, beforeAll, expect, it } from "vitest";
import * as schema from "@/lib/db/schema";
import { chunkPages } from "@/lib/rag/chunk";
import { getEmbedder } from "@/lib/rag/embed";
import { extractPdf } from "@/lib/rag/extract";
import { retrieve } from "@/lib/rag/retrieve";

const root = process.cwd();
const TOPICS = 16;
const PAGES = 50;
/** Topik t muncul di halaman t+1, t+17, t+33, t+49 (lihat scripts/make-fixtures.mjs). */
const pagesForTopic = (t: number) => [0, 1, 2, 3].map((r) => t + 1 + r * TOPICS).filter((p) => p <= PAGES);

const pg = new PGlite({ extensions: { vector } });
const db = drizzle(pg, { schema });
const ids = { user: "eval-user", course: "00000000-0000-4000-8000-000000000001" };
const embedder = getEmbedder();

beforeAll(async () => {
  await migrate(db, { migrationsFolder: path.join(root, "drizzle") });
  await db.insert(schema.user).values({ id: ids.user, name: "Eval", email: "eval@studymate.test" });
  await db.insert(schema.courses).values({ id: ids.course, userId: ids.user, name: "Matematika Diskrit" });

  const pages = await extractPdf(new Uint8Array(readFileSync(path.join(root, "test/fixtures/graf-50hlm.pdf"))));
  const chunks = chunkPages(pages);
  const [doc] = await db
    .insert(schema.documents)
    .values({
      courseId: ids.course,
      userId: ids.user,
      title: "Bab3-Graf.pdf",
      fileKey: "eval",
      mime: "application/pdf",
      sizeBytes: 0,
      pageCount: pages.length,
      status: "ready",
      chunkCount: chunks.length,
    })
    .returning();
  const vectors = embedder ? await embedder.embed(chunks.map((c) => c.content), "document") : [];
  await db.insert(schema.chunks).values(
    chunks.map((c, i) => ({
      documentId: doc!.id,
      courseId: ids.course,
      userId: ids.user,
      ordinal: c.ordinal,
      pageStart: c.pageStart,
      pageEnd: c.pageEnd,
      content: c.content,
      tokenCount: c.tokenCount,
      embedding: vectors[i] ?? null,
    })),
  );
}, 120_000);

afterAll(async () => {
  await pg.close();
});

it("retrieval memenuhi target recall@6 ≥ 0.8", async () => {
  const questions = readFileSync(path.join(root, "eval/questions.jsonl"), "utf8")
    .split("\n")
    .filter(Boolean)
    .map((l) => JSON.parse(l) as { q: string; topic: number });

  const ks = [1, 3, 6];
  const hits: Record<number, number> = { 1: 0, 3: 0, 6: 0 };
  let mrr = 0;
  const misses: string[] = [];

  for (const { q, topic } of questions) {
    const expected = pagesForTopic(topic);
    const results = await retrieve(db, { userId: ids.user, courseId: ids.course, query: q, k: 6, embedder });
    const firstHit = results.findIndex((r) => expected.some((p) => p >= r.pageStart && p <= r.pageEnd));
    for (const k of ks) if (firstHit >= 0 && firstHit < k) hits[k]!++;
    if (firstHit >= 0) mrr += 1 / (firstHit + 1);
    else misses.push(q);
  }

  const n = questions.length;
  const fmt = (x: number) => x.toFixed(2);
  const mode = embedder ? `hybrid (FTS + ${embedder.model})` : "full-text saja (tanpa embedding)";
  console.log(
    [
      "",
      `Evaluasi retrieval — ${n} pertanyaan, mode: ${mode}`,
      "| metrik | nilai |",
      "|---|---|",
      ...ks.map((k) => `| recall@${k} | ${fmt(hits[k]! / n)} |`),
      `| MRR | ${fmt(mrr / n)} |`,
      misses.length ? `\nTidak ditemukan di top-6:\n- ${misses.join("\n- ")}` : "",
    ].join("\n"),
  );

  expect(hits[6]! / n).toBeGreaterThanOrEqual(0.8);
}, 120_000);
