import "server-only";
import { and, inArray, isNull, or, eq } from "drizzle-orm";
import { db, schema } from "@/lib/db";
import { getEmbedder } from "./embed";
import { processDocument } from "./ingest";

/**
 * Antrean ingest di dalam proses (concurrency 1).
 * Cukup untuk dev dan server Node yang selalu hidup. Di serverless (Vercel) ganti dengan
 * Inngest / queue sungguhan — pemanggil cukup memanggil enqueueDocument().
 */

type QueueState = { pending: string[]; running: boolean; recovered: boolean };
const g = globalThis as typeof globalThis & { __studymateIngest?: QueueState };
const state: QueueState = (g.__studymateIngest ??= { pending: [], running: false, recovered: false });

export function enqueueDocument(documentId: string) {
  if (!state.pending.includes(documentId)) state.pending.push(documentId);
  void drain();
}

async function drain() {
  if (state.running) return;
  state.running = true;
  try {
    while (state.pending.length > 0) {
      const id = state.pending.shift()!;
      await processDocument(id).catch((err) =>
        console.error(JSON.stringify({ scope: "ingest", msg: "unhandled", documentId: id, error: String(err) })),
      );
    }
  } finally {
    state.running = false;
  }
}

/**
 * Saat server mulai: lanjutkan dokumen yang tertinggal (queued/processing saat server mati),
 * dan isi embedding untuk dokumen 'ready' yang belum punya (mis. API key baru ditambahkan).
 */
export async function recoverPendingDocuments() {
  if (state.recovered) return;
  state.recovered = true;

  const statusFilter = getEmbedder()
    ? or(
        inArray(schema.documents.status, ["queued", "processing"]),
        and(eq(schema.documents.status, "ready"), isNull(schema.documents.embeddingModel)),
      )
    : inArray(schema.documents.status, ["queued", "processing"]);

  const rows = await db
    .select({ id: schema.documents.id })
    .from(schema.documents)
    .where(and(isNull(schema.documents.deletedAt), statusFilter));

  if (rows.length > 0) {
    // Reset 'processing' yang terputus agar diproses ulang dari awal.
    await db
      .update(schema.documents)
      .set({ status: "queued" })
      .where(and(inArray(schema.documents.id, rows.map((r) => r.id)), eq(schema.documents.status, "processing")));
    console.log(JSON.stringify({ scope: "ingest", msg: "recover", count: rows.length }));
    for (const r of rows) enqueueDocument(r.id);
  }
}
