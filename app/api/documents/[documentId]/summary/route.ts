import { and, asc, eq, isNull } from "drizzle-orm";
import { NextResponse } from "next/server";
import { CHAT_MODEL, SYSTEM_SUMMARY, SYSTEM_SUMMARY_MERGE, llm, llmEnabled } from "@/lib/ai/llm";
import { getSessionUser, isUuid, ownedDocument } from "@/lib/dal";
import { db, schema } from "@/lib/db";
import { PageMarkerStream, formatPages, groupPages } from "@/lib/rag/pages";

/**
 * POST /api/documents/[id]/summary — buat (atau buat ulang) ringkasan dokumen, streaming NDJSON.
 * Event: { t: "text", text } | { t: "done" } | { t: "error", message }
 */
export type SummaryEvent = { t: "text"; text: string } | { t: "done" } | { t: "error"; message: string };

/** Di atas batas ini dokumen diringkas per bagian dulu, lalu digabung. */
const SINGLE_PASS_CHARS = 300_000;

export async function POST(request: Request, ctx: RouteContext<"/api/documents/[documentId]/summary">) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Sesi berakhir. Masuk lagi." }, { status: 401 });
  const { documentId } = await ctx.params;
  if (!isUuid(documentId)) return NextResponse.json({ error: "Dokumen tidak ditemukan." }, { status: 404 });

  const [doc] = await db
    .select({ id: schema.documents.id, title: schema.documents.title, pageCount: schema.documents.pageCount, status: schema.documents.status })
    .from(schema.documents)
    .where(and(ownedDocument(documentId, user.id), isNull(schema.documents.deletedAt)))
    .limit(1);
  if (!doc) return NextResponse.json({ error: "Dokumen tidak ditemukan." }, { status: 404 });
  if (doc.status !== "ready") return NextResponse.json({ error: "Dokumen belum selesai diproses." }, { status: 409 });
  if (!llmEnabled) {
    return NextResponse.json({ error: "Ringkasan belum aktif: isi OPENROUTER_API_KEY di .env.local." }, { status: 503 });
  }

  const pages = await db
    .select({ page: schema.documentPages.page, text: schema.documentPages.text })
    .from(schema.documentPages)
    .where(eq(schema.documentPages.documentId, doc.id))
    .orderBy(asc(schema.documentPages.page));
  if (pages.length === 0) {
    return NextResponse.json(
      { error: "Teks per halaman belum tersedia untuk dokumen ini. Unggah ulang dokumennya." },
      { status: 409 },
    );
  }

  const encoder = new TextEncoder();
  const signal = request.signal;
  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      const send = (e: SummaryEvent) => controller.enqueue(encoder.encode(`${JSON.stringify(e)}\n`));
      const started = Date.now();
      try {
        const total = pages.reduce((n, p) => n + p.text.length, 0);
        let system = SYSTEM_SUMMARY;
        let userContent = `Judul dokumen: ${doc.title}\n\n${formatPages(pages)}`;

        if (total > SINGLE_PASS_CHARS) {
          // Dokumen sangat panjang: ringkas per bagian (tanpa streaming), lalu gabungkan.
          const partials: string[] = [];
          for (const group of groupPages(pages, SINGLE_PASS_CHARS / 2)) {
            const res = await llm().chat.completions.create(
              { model: CHAT_MODEL, messages: [{ role: "system", content: SYSTEM_SUMMARY }, { role: "user", content: formatPages(group) }] },
              { signal },
            );
            partials.push(res.choices[0]?.message?.content ?? "");
          }
          system = SYSTEM_SUMMARY_MERGE;
          userContent = `Judul dokumen: ${doc.title}\n\n${partials.map((p, i) => `Bagian ${i + 1}:\n${p}`).join("\n\n")}`;
        }

        const markers = new PageMarkerStream(doc.pageCount ?? pages.length);
        const completion = await llm().chat.completions.create(
          { model: CHAT_MODEL, stream: true, messages: [{ role: "system", content: system }, { role: "user", content: userContent }] },
          { signal },
        );
        let content = "";
        for await (const chunk of completion) {
          const delta = chunk.choices[0]?.delta?.content;
          if (!delta) continue;
          const out = markers.push(delta);
          if (out) {
            content += out;
            send({ t: "text", text: out });
          }
        }
        const rest = markers.flush();
        if (rest) {
          content += rest;
          send({ t: "text", text: rest });
        }

        await db
          .insert(schema.summaries)
          .values({ documentId: doc.id, userId: user.id, content: content.trim(), model: CHAT_MODEL })
          .onConflictDoUpdate({
            target: schema.summaries.documentId,
            set: { content: content.trim(), model: CHAT_MODEL, createdAt: new Date() },
          });
        console.log(JSON.stringify({ scope: "summary", msg: "done", documentId: doc.id, pages: pages.length, ms: Date.now() - started }));
        send({ t: "done" });
      } catch (err) {
        if (!signal.aborted) {
          console.error(JSON.stringify({ scope: "summary", msg: "error", error: String(err) }));
          send({ t: "error", message: "Ringkasan gagal dibuat karena masalah di server model. Coba lagi." });
        }
      } finally {
        controller.close();
      }
    },
  });

  return new Response(stream, {
    headers: { "Content-Type": "application/x-ndjson; charset=utf-8", "Cache-Control": "no-store" },
  });
}
