import { and, cosineDistance, eq, inArray, isNotNull, isNull, sql } from "drizzle-orm";
import type { PgDatabase, PgQueryResultHKT } from "drizzle-orm/pg-core";
import * as schema from "@/lib/db/schema";
import type { Embedder } from "./embed";
import { keywords } from "./text";

/**
 * Hybrid retrieval: full-text search (tsvector) + vektor (pgvector, kalau ada embedding),
 * digabung dengan Reciprocal Rank Fusion. Fungsi murni terhadap `db` supaya bisa dipakai
 * di route chat maupun skrip evaluasi.
 */

type AnyDb = PgDatabase<PgQueryResultHKT, typeof schema>;

export type RetrievedChunk = {
  chunkId: string;
  documentId: string;
  documentTitle: string;
  pageStart: number;
  pageEnd: number;
  content: string;
  score: number;
  ftsRank: number | null;
  vecRank: number | null;
};

export type RetrieveOptions = {
  userId: string;
  courseId: string;
  query: string;
  /** Batasi ke dokumen tertentu (checkbox "pakai di chat"). Kosong/undefined = semua dokumen siap. */
  documentIds?: string[];
  k?: number;
  embedder?: Embedder | null;
};

const CANDIDATES = 20;
const RRF_K = 60;

export async function retrieve(db: AnyDb, opt: RetrieveOptions): Promise<RetrievedChunk[]> {
  const k = opt.k ?? 8;
  const c = schema.chunks;
  const d = schema.documents;

  const scope = and(
    eq(c.userId, opt.userId),
    eq(c.courseId, opt.courseId),
    isNull(d.deletedAt),
    eq(d.status, "ready"),
    opt.documentIds && opt.documentIds.length > 0 ? inArray(c.documentId, opt.documentIds) : undefined,
  );

  const columns = {
    chunkId: c.id,
    documentId: c.documentId,
    documentTitle: d.title,
    pageStart: c.pageStart,
    pageEnd: c.pageEnd,
    content: c.content,
  };

  // 1) Full-text: OR atas kata kunci (pertanyaan alami jarang memuat semua kata persis).
  const terms = [...new Set(keywords(opt.query))].slice(0, 24);
  const ftsRows =
    terms.length === 0
      ? []
      : await (async () => {
          const tsquery = sql`to_tsquery('simple', ${terms.join(" | ")})`;
          return db
            .select({ ...columns, rank: sql<number>`ts_rank_cd(${c.tsv}, ${tsquery}, 32)` })
            .from(c)
            .innerJoin(d, eq(d.id, c.documentId))
            .where(and(scope, sql`${c.tsv} @@ ${tsquery}`))
            .orderBy(sql`ts_rank_cd(${c.tsv}, ${tsquery}, 32) desc`)
            .limit(CANDIDATES);
        })();

  // 2) Vektor: hanya kalau embedder aktif dan chunk punya embedding.
  let vecRows: typeof ftsRows = [];
  if (opt.embedder) {
    try {
      const [vector] = await opt.embedder.embed([opt.query], "query");
      if (vector) {
        const distance = cosineDistance(c.embedding, vector);
        vecRows = await db
          .select({ ...columns, rank: sql<number>`1 - (${distance})` })
          .from(c)
          .innerJoin(d, eq(d.id, c.documentId))
          .where(and(scope, isNotNull(c.embedding)))
          .orderBy(distance)
          .limit(CANDIDATES);
      }
    } catch (err) {
      // Pencarian tetap jalan dengan full-text kalau API embedding bermasalah.
      console.error(JSON.stringify({ scope: "retrieve", msg: "embed_query_error", error: String(err) }));
    }
  }

  // 3) Reciprocal Rank Fusion.
  const fused = new Map<string, RetrievedChunk>();
  const add = (rows: typeof ftsRows, key: "ftsRank" | "vecRank") => {
    rows.forEach((row, i) => {
      const existing = fused.get(row.chunkId) ?? {
        chunkId: row.chunkId,
        documentId: row.documentId,
        documentTitle: row.documentTitle,
        pageStart: row.pageStart,
        pageEnd: row.pageEnd,
        content: row.content,
        score: 0,
        ftsRank: null,
        vecRank: null,
      };
      existing.score += 1 / (RRF_K + i + 1);
      existing[key] = i + 1;
      fused.set(row.chunkId, existing);
    });
  };
  add(ftsRows, "ftsRank");
  add(vecRows, "vecRank");

  return [...fused.values()].sort((a, b) => b.score - a.score).slice(0, k);
}
