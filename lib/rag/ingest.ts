import "server-only";
import { and, asc, eq, isNull } from "drizzle-orm";
import { db, schema } from "@/lib/db";
import { storage } from "@/lib/storage";
import { chunkPages } from "./chunk";
import { getEmbedder } from "./embed";
import { IngestError, extractPdf } from "./extract";
import { extractDocx, extractPptx } from "./office";

const log = (msg: string, extra: Record<string, unknown> = {}) =>
  console.log(JSON.stringify({ scope: "ingest", msg, ...extra }));

/**
 * Proses satu dokumen: ekstraksi → chunking → simpan → embedding.
 * Idempoten: chunk lama dihapus dulu, jadi aman diulang (retry / restart server).
 * Untuk dokumen yang sudah 'ready' tapi belum punya embedding, hanya langkah embedding yang dijalankan.
 */
export async function processDocument(documentId: string) {
  const [doc] = await db.select().from(schema.documents).where(eq(schema.documents.id, documentId)).limit(1);
  if (!doc || doc.deletedAt) return;

  if (doc.status === "ready") {
    if (!doc.embeddingModel) await embedDocument(doc.id);
    return;
  }

  const started = Date.now();
  await setStatus(doc.id, { status: "processing", error: null });

  try {
    const data = await storage.get(doc.fileKey);
    const pages = doc.fileKey.endsWith(".pptx")
      ? await extractPptx(data)
      : doc.fileKey.endsWith(".docx")
        ? await extractDocx(data)
        : await extractPdf(data);
    const chunks = chunkPages(pages);
    if (chunks.length === 0) throw new IngestError("Tidak ada teks yang bisa dibaca di PDF ini.");

    await db.transaction(async (tx) => {
      await tx.delete(schema.chunks).where(eq(schema.chunks.documentId, doc.id));
      await tx.delete(schema.documentPages).where(eq(schema.documentPages.documentId, doc.id));
      for (let i = 0; i < pages.length; i += 200) {
        await tx
          .insert(schema.documentPages)
          .values(pages.slice(i, i + 200).map((p) => ({ documentId: doc.id, page: p.page, text: p.text })));
      }
      for (let i = 0; i < chunks.length; i += 200) {
        await tx.insert(schema.chunks).values(
          chunks.slice(i, i + 200).map((c) => ({
            documentId: doc.id,
            courseId: doc.courseId,
            userId: doc.userId,
            ordinal: c.ordinal,
            pageStart: c.pageStart,
            pageEnd: c.pageEnd,
            content: c.content,
            tokenCount: c.tokenCount,
          })),
        );
      }
      await tx
        .update(schema.documents)
        .set({ status: "ready", pageCount: pages.length, chunkCount: chunks.length, embeddingModel: null, error: null })
        .where(eq(schema.documents.id, doc.id));
    });
    log("extracted", { documentId: doc.id, pages: pages.length, chunks: chunks.length, ms: Date.now() - started });

    // Embedding setelah status 'ready': dokumen sudah bisa dicari dengan kata kunci sambil menunggu.
    await embedDocument(doc.id);
    log("done", { documentId: doc.id, ms: Date.now() - started });
  } catch (err) {
    if (err instanceof IngestError) {
      await setStatus(doc.id, { status: "failed", error: err.userMessage });
      log("rejected", { documentId: doc.id, reason: err.userMessage });
      return;
    }
    console.error(JSON.stringify({ scope: "ingest", msg: "error", documentId: doc.id, error: String(err) }));
    await setStatus(doc.id, {
      status: "failed",
      error: "Gagal memproses karena kesalahan di server. Coba lagi.",
    });
  }
}

/** Isi embedding untuk chunk yang belum punya. Gagal embedding tidak membuat dokumen gagal. */
async function embedDocument(documentId: string) {
  const embedder = getEmbedder();
  if (!embedder) return;

  const started = Date.now();
  try {
    const rows = await db
      .select({ id: schema.chunks.id, content: schema.chunks.content })
      .from(schema.chunks)
      .where(and(eq(schema.chunks.documentId, documentId), isNull(schema.chunks.embedding)))
      .orderBy(asc(schema.chunks.ordinal));

    const vectors = await embedder.embed(
      rows.map((r) => r.content),
      "document",
    );
    for (let i = 0; i < rows.length; i++) {
      await db.update(schema.chunks).set({ embedding: vectors[i] }).where(eq(schema.chunks.id, rows[i]!.id));
    }
    await db
      .update(schema.documents)
      .set({ embeddingModel: embedder.model })
      .where(eq(schema.documents.id, documentId));
    log("embedded", { documentId, chunks: rows.length, model: embedder.model, ms: Date.now() - started });
  } catch (err) {
    console.error(JSON.stringify({ scope: "ingest", msg: "embed_error", documentId, error: String(err) }));
  }
}

async function setStatus(id: string, values: { status: string; error: string | null }) {
  await db.update(schema.documents).set(values).where(eq(schema.documents.id, id));
}
