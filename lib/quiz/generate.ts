import "server-only";
import { and, asc, eq, inArray, isNull } from "drizzle-orm";
import { CHAT_MODEL, llm } from "@/lib/ai/llm";
import { db, schema } from "@/lib/db";
import type { StoredCitation } from "@/lib/db/schema";
import { bestSentence, pageForQuote } from "@/lib/rag/cite";
import { QUIZ_JSON_SCHEMA, validateQuestions, type QuizType, type RawQuestion } from "./validate";

export type Difficulty = "mudah" | "sedang" | "sulit";
export type GenerateInput = {
  userId: string;
  courseId: string;
  documentIds: string[];
  count: 5 | 10 | 20;
  type: QuizType;
  difficulty: Difficulty;
};

export class QuizError extends Error {}

const MAX_SOURCES = 24;

const SYSTEM_QUIZ = `Kamu membuat soal latihan ujian dari materi kuliah mahasiswa.

Aturan:
- Setiap soal HARUS bisa dijawab dari satu sumber bertanda [S1], [S2], dan seterusnya. Isi "source" dengan nomor sumber itu.
- Pilihan ganda ("mcq"): tepat 4 opsi, satu benar, pengecoh masuk akal (kesalahan konsep yang umum), tanpa "semua benar" atau "semua salah". "answerIndex" = indeks opsi benar (0 sampai 3).
- Isian singkat ("short"): jawaban 1 sampai 6 kata yang tidak ambigu (istilah, angka, nama algoritma). "options" kosong dan "answerIndex" null.
- "explanation": 1 sampai 2 kalimat yang menjelaskan kenapa jawabannya benar, berdasarkan sumber.
- Sebar soal ke berbagai sumber dan topik; jangan mengulang konsep yang sama.
- Tingkat kesulitan: mudah = mengingat definisi; sedang = memahami dan membedakan konsep; sulit = menerapkan ke contoh atau kasus.
- Bahasa Indonesia yang jelas. Tanpa emoji.`;

/** Ambil potongan materi tersebar merata dari dokumen yang dipilih (bukan hanya bagian awal). */
async function pickSources(input: GenerateInput) {
  const rows = await db
    .select({
      chunkId: schema.chunks.id,
      documentId: schema.chunks.documentId,
      documentTitle: schema.documents.title,
      pageStart: schema.chunks.pageStart,
      pageEnd: schema.chunks.pageEnd,
      content: schema.chunks.content,
    })
    .from(schema.chunks)
    .innerJoin(schema.documents, eq(schema.documents.id, schema.chunks.documentId))
    .where(
      and(
        eq(schema.chunks.userId, input.userId),
        eq(schema.chunks.courseId, input.courseId),
        inArray(schema.chunks.documentId, input.documentIds),
        isNull(schema.documents.deletedAt),
        eq(schema.documents.status, "ready"),
      ),
    )
    .orderBy(asc(schema.documents.createdAt), asc(schema.chunks.ordinal));
  const want = Math.min(MAX_SOURCES, Math.max(input.count + 4, 8));
  if (rows.length <= want) return rows;
  const step = rows.length / want;
  return Array.from({ length: want }, (_, i) => rows[Math.floor(i * step)]!);
}

function typeInstruction(type: QuizType, count: number) {
  if (type === "mcq") return `Buat ${count} soal pilihan ganda.`;
  if (type === "short") return `Buat ${count} soal isian singkat.`;
  const mcq = Math.ceil(count * 0.7);
  return `Buat ${count} soal: ${mcq} pilihan ganda dan ${count - mcq} isian singkat.`;
}

async function ask(input: GenerateInput, sourcesText: string, feedback?: string): Promise<unknown> {
  const res = await llm().chat.completions.create({
    model: CHAT_MODEL,
    messages: [
      { role: "system", content: SYSTEM_QUIZ },
      {
        role: "user",
        content: `${typeInstruction(input.type, input.count)} Tingkat kesulitan: ${input.difficulty}.\n\n${sourcesText}${
          feedback ? `\n\nPercobaan sebelumnya ditolak karena: ${feedback}. Perbaiki.` : ""
        }`,
      },
    ],
    response_format: { type: "json_schema", json_schema: { name: "kuis", strict: true, schema: QUIZ_JSON_SCHEMA } },
  });
  const text = res.choices[0]?.message?.content ?? "";
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}

/** Buat kuis, validasi setiap soal, lampirkan sitasi dari kalimat asli materi, simpan. */
export async function generateQuiz(input: GenerateInput) {
  const sources = await pickSources(input);
  if (sources.length === 0) throw new QuizError("Dokumen yang dipilih belum punya teks yang siap dipakai.");

  const sourcesText = sources
    .map((s, i) => {
      const pages = s.pageStart === s.pageEnd ? `hlm. ${s.pageStart}` : `hlm. ${s.pageStart}–${s.pageEnd}`;
      return `[S${i + 1}] ${s.documentTitle}, ${pages}\n${s.content}`;
    })
    .join("\n\n");

  // Satu percobaan ulang kalau terlalu banyak soal yang ditolak validasi.
  let valid: RawQuestion[] = [];
  let feedback: string | undefined;
  for (let attempt = 0; attempt < 2; attempt++) {
    const result = validateQuestions(await ask(input, sourcesText, feedback), { type: input.type, sourceCount: sources.length });
    if (result.valid.length > valid.length) valid = result.valid;
    if (valid.length >= input.count) break;
    feedback = result.problems.slice(0, 5).join("; ") || "jumlah soal kurang";
  }
  valid = valid.slice(0, input.count);
  if (valid.length < Math.ceil(input.count / 2)) {
    throw new QuizError("Model gagal membuat soal yang valid. Coba lagi, atau pilih jumlah soal lebih sedikit.");
  }

  // Sitasi pembahasan: kalimat asli dari sumber + halaman persis.
  const docIds = [...new Set(sources.map((s) => s.documentId))];
  const pageRows = await db
    .select()
    .from(schema.documentPages)
    .where(inArray(schema.documentPages.documentId, docIds));
  const pagesFor = (docId: string, from: number, to: number) =>
    pageRows.filter((p) => p.documentId === docId && p.page >= from && p.page <= to).sort((a, b) => a.page - b.page);

  const questions = valid.map((q, i) => {
    const src = sources[q.source - 1]!;
    const quote = bestSentence(`${q.prompt} ${q.answer} ${q.explanation}`, src.content);
    const citation: StoredCitation = {
      n: 1,
      documentId: src.documentId,
      documentTitle: src.documentTitle,
      page: pageForQuote(quote, pagesFor(src.documentId, src.pageStart, src.pageEnd), src.pageStart),
      quote,
    };
    return { ordinal: i, type: q.type, prompt: q.prompt, options: q.options, answerIndex: q.answerIndex, answer: q.answer, explanation: q.explanation, citation };
  });

  const docTitles = [...new Set(sources.map((s) => s.documentTitle))];
  const title = `${questions.length} soal · ${docTitles.length === 1 ? docTitles[0] : `${docTitles.length} dokumen`}`;

  return db.transaction(async (tx) => {
    const [quiz] = await tx
      .insert(schema.quizzes)
      .values({
        courseId: input.courseId,
        userId: input.userId,
        title,
        documentIds: input.documentIds,
        difficulty: input.difficulty,
        model: CHAT_MODEL,
      })
      .returning({ id: schema.quizzes.id });
    await tx.insert(schema.quizQuestions).values(questions.map((q) => ({ ...q, quizId: quiz!.id })));
    return { quizId: quiz!.id, count: questions.length };
  });
}
