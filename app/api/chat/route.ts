import { and, asc, desc, eq, inArray } from "drizzle-orm";
import { NextResponse } from "next/server";
import { z } from "zod";
import { CHAT_MODEL, SYSTEM_GENERAL, SYSTEM_MATERIAL, llm, llmEnabled, rewriteQuery, type HistoryTurn } from "@/lib/ai/llm";
import { findOwnedCourse, getSessionUser } from "@/lib/dal";
import { db, schema } from "@/lib/db";
import type { StoredCitation } from "@/lib/db/schema";
import { MarkerStream, bestSentence, pageForQuote } from "@/lib/rag/cite";
import { getEmbedder } from "@/lib/rag/embed";
import { retrieve, type RetrievedChunk } from "@/lib/rag/retrieve";

/**
 * POST /api/chat — tanya jawab dengan materi, streaming NDJSON.
 * Event: meta | status | text | cite | done | error (lihat type ChatEvent).
 */

export const maxDuration = 60;

export type ChatEvent =
  | { t: "meta"; chatId: string; title: string }
  | { t: "status"; s: "searching" | "writing" }
  | { t: "text"; text: string }
  | { t: "cite"; citation: StoredCitation }
  | { t: "done"; messageId: string; noAnswer: boolean; general: boolean }
  | { t: "error"; message: string };

const body = z.object({
  courseId: z.uuid(),
  chatId: z.uuid().nullish(),
  question: z.string().trim().min(1).max(2000),
  documentIds: z.array(z.uuid()).max(200).optional(),
  general: z.boolean().optional(),
});

const NOT_FOUND = "Aku tidak menemukan ini di materi kamu.";

// Batas sederhana per user (per proses): 15 pertanyaan per menit.
const hits = new Map<string, number[]>();
function rateLimited(userId: string) {
  const now = Date.now();
  const recent = (hits.get(userId) ?? []).filter((t) => now - t < 60_000);
  recent.push(now);
  hits.set(userId, recent);
  return recent.length > 15;
}

const stripCites = (s: string) => s.replace(/\[\d+\]\(#cite-\d+\)/g, "");

export async function POST(request: Request) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Sesi berakhir. Masuk lagi." }, { status: 401 });

  const parsed = body.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Permintaan tidak valid." }, { status: 400 });
  const input = parsed.data;

  const course = await findOwnedCourse(user.id, input.courseId);
  if (!course) return NextResponse.json({ error: "Mata kuliah tidak ditemukan." }, { status: 404 });

  if (!llmEnabled) {
    return NextResponse.json(
      { error: "Tanya jawab belum aktif: isi OPENROUTER_API_KEY di .env.local lalu nyalakan ulang server." },
      { status: 503 },
    );
  }
  if (rateLimited(user.id)) {
    return NextResponse.json({ error: "Terlalu banyak pertanyaan. Tunggu sebentar lalu coba lagi." }, { status: 429 });
  }

  // Percakapan: lanjutkan milik user, atau buat baru.
  let chat: { id: string; title: string } | undefined;
  if (input.chatId) {
    [chat] = await db
      .select({ id: schema.chats.id, title: schema.chats.title })
      .from(schema.chats)
      .where(
        and(
          eq(schema.chats.id, input.chatId),
          eq(schema.chats.userId, user.id),
          eq(schema.chats.courseId, course.id),
        ),
      )
      .limit(1);
    if (!chat) return NextResponse.json({ error: "Percakapan tidak ditemukan." }, { status: 404 });
  } else {
    const title = input.question.length > 60 ? `${input.question.slice(0, 57).trimEnd()}…` : input.question;
    [chat] = await db
      .insert(schema.chats)
      .values({ courseId: course.id, userId: user.id, title })
      .returning({ id: schema.chats.id, title: schema.chats.title });
  }
  const chatId = chat!.id;

  const previous = await db
    .select({ role: schema.messages.role, content: schema.messages.content })
    .from(schema.messages)
    .where(eq(schema.messages.chatId, chatId))
    .orderBy(desc(schema.messages.createdAt))
    .limit(6);
  const history: HistoryTurn[] = previous
    .reverse()
    .map((m) => ({ role: m.role as HistoryTurn["role"], content: stripCites(m.content) }));

  // "Jawab dari pengetahuan umum" adalah lanjutan dari pertanyaan yang sama (sudah tersimpan).
  if (!input.general) {
    await db.insert(schema.messages).values({ chatId, role: "user", content: input.question });
  }

  const encoder = new TextEncoder();
  const signal = request.signal;

  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      const send = (e: ChatEvent) => controller.enqueue(encoder.encode(`${JSON.stringify(e)}\n`));
      const started = Date.now();
      let content = "";
      const citations: StoredCitation[] = [];
      const general = Boolean(input.general);

      try {
        send({ t: "meta", chatId, title: chat!.title });

        let sources: RetrievedChunk[] = [];
        if (!general) {
          send({ t: "status", s: "searching" });
          const query = await rewriteQuery(history, input.question, signal);
          sources = await retrieve(db, {
            userId: user.id,
            courseId: course.id,
            query,
            documentIds: input.documentIds,
            k: 8,
            embedder: getEmbedder(),
          });
        }

        if (!general && sources.length === 0) {
          // Tidak ada potongan yang relevan: jangan panggil model, jangan mengarang.
          content = NOT_FOUND;
          send({ t: "text", text: content });
        } else {
          const pages = await loadPages(sources);
          const seen = new Map<string, number>();
          const markers = new MarkerStream((sourceIndex, claim) => {
            const chunk = sources[sourceIndex - 1];
            if (!chunk) return null;
            const quote = bestSentence(claim, chunk.content);
            const key = `${chunk.chunkId}|${quote}`;
            const existing = seen.get(key);
            if (existing) return existing;
            const citation: StoredCitation = {
              n: citations.length + 1,
              documentId: chunk.documentId,
              documentTitle: chunk.documentTitle,
              page: pageForQuote(quote, pages.get(chunk.documentId) ?? [], chunk.pageStart),
              quote,
            };
            citations.push(citation);
            seen.set(key, citation.n);
            send({ t: "cite", citation });
            return citation.n;
          });

          send({ t: "status", s: "writing" });
          const completion = await llm().chat.completions.create(
            {
              model: CHAT_MODEL,
              stream: true,
              messages: [
                { role: "system", content: general ? SYSTEM_GENERAL : SYSTEM_MATERIAL },
                ...history,
                { role: "user", content: general ? input.question : formatSources(sources, input.question) },
              ],
            },
            { signal },
          );

          for await (const chunk of completion) {
            const choice = chunk.choices[0];
            const delta = choice?.delta?.content;
            if (delta) {
              const out = general ? delta : markers.push(delta);
              if (out) {
                content += out;
                send({ t: "text", text: out });
              }
            }
            if (choice?.finish_reason === "content_filter") {
              const note = "\n\nJawaban dihentikan oleh filter konten penyedia model.";
              content += note;
              send({ t: "text", text: note });
            }
          }
          if (!general) {
            const rest = markers.flush();
            if (rest) {
              content += rest;
              send({ t: "text", text: rest });
            }
          }
        }

        const [saved] = await db
          .insert(schema.messages)
          .values({ chatId, role: "assistant", content: content.trim(), citations, general, model: CHAT_MODEL })
          .returning({ id: schema.messages.id });
        await db.update(schema.chats).set({ updatedAt: new Date() }).where(eq(schema.chats.id, chatId));

        console.log(
          JSON.stringify({
            scope: "chat",
            msg: "answered",
            model: CHAT_MODEL,
            general,
            sources: sources.length,
            citations: citations.length,
            ms: Date.now() - started,
          }),
        );
        send({ t: "done", messageId: saved!.id, noAnswer: !general && citations.length === 0, general });
      } catch (err) {
        if (!signal.aborted) {
          console.error(JSON.stringify({ scope: "chat", msg: "error", error: String(err) }));
          send({ t: "error", message: "Jawaban gagal dibuat karena masalah di server model. Coba lagi." });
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

function formatSources(sources: RetrievedChunk[], question: string) {
  const blocks = sources.map((s, i) => {
    const pages = s.pageStart === s.pageEnd ? `hlm. ${s.pageStart}` : `hlm. ${s.pageStart}–${s.pageEnd}`;
    return `[S${i + 1}] ${s.documentTitle}, ${pages}\n${s.content}`;
  });
  return `Sumber dari materi kuliah:\n\n${blocks.join("\n\n")}\n\nPertanyaan: ${question}`;
}

/** Teks per halaman untuk rentang halaman setiap chunk (untuk memetakan kutipan ke halaman persis). */
async function loadPages(sources: RetrievedChunk[]) {
  const byDoc = new Map<string, { page: number; text: string }[]>();
  const docIds = [...new Set(sources.map((s) => s.documentId))];
  if (docIds.length === 0) return byDoc;
  const wanted = new Set(sources.flatMap((s) => range(s.pageStart, s.pageEnd).map((p) => `${s.documentId}:${p}`)));
  const rows = await db
    .select()
    .from(schema.documentPages)
    .where(inArray(schema.documentPages.documentId, docIds))
    .orderBy(asc(schema.documentPages.page));
  for (const r of rows) {
    if (!wanted.has(`${r.documentId}:${r.page}`)) continue;
    const list = byDoc.get(r.documentId) ?? [];
    list.push({ page: r.page, text: r.text });
    byDoc.set(r.documentId, list);
  }
  return byDoc;
}

const range = (a: number, b: number) => Array.from({ length: b - a + 1 }, (_, i) => a + i);
