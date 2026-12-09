import { and, eq, inArray, isNull } from "drizzle-orm";
import { NextResponse } from "next/server";
import { z } from "zod";
import { llmEnabled } from "@/lib/ai/llm";
import { findOwnedCourse, getSessionUser } from "@/lib/dal";
import { db, schema } from "@/lib/db";
import { QuizError, generateQuiz } from "@/lib/quiz/generate";

export const maxDuration = 60;

const body = z.object({
  courseId: z.uuid(),
  documentIds: z.array(z.uuid()).min(1, "Pilih minimal satu dokumen.").max(50),
  count: z.union([z.literal(5), z.literal(10), z.literal(20)]),
  type: z.enum(["mcq", "short", "mixed"]),
  difficulty: z.enum(["mudah", "sedang", "sulit"]),
});

const recent = new Map<string, number[]>();

/** POST /api/quizzes — buat kuis dari dokumen yang dipilih. Mengembalikan { quizId }. */
export async function POST(request: Request) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Sesi berakhir. Masuk lagi." }, { status: 401 });

  const parsed = body.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Permintaan tidak valid." }, { status: 400 });
  }
  const input = parsed.data;

  const course = await findOwnedCourse(user.id, input.courseId);
  if (!course) return NextResponse.json({ error: "Mata kuliah tidak ditemukan." }, { status: 404 });
  if (!llmEnabled) return NextResponse.json({ error: "Kuis belum aktif: isi OPENROUTER_API_KEY di .env.local." }, { status: 503 });

  // Maks. 5 kuis per 10 menit per user.
  const now = Date.now();
  const hits = (recent.get(user.id) ?? []).filter((t) => now - t < 10 * 60_000);
  if (hits.length >= 5) return NextResponse.json({ error: "Terlalu banyak kuis dibuat. Tunggu beberapa menit." }, { status: 429 });
  hits.push(now);
  recent.set(user.id, hits);

  // Semua dokumen harus milik user, di mata kuliah ini, dan siap.
  const docs = await db
    .select({ id: schema.documents.id })
    .from(schema.documents)
    .where(
      and(
        inArray(schema.documents.id, input.documentIds),
        eq(schema.documents.userId, user.id),
        eq(schema.documents.courseId, course.id),
        eq(schema.documents.status, "ready"),
        isNull(schema.documents.deletedAt),
      ),
    );
  if (docs.length !== new Set(input.documentIds).size) {
    return NextResponse.json({ error: "Ada dokumen yang tidak ditemukan atau belum siap." }, { status: 400 });
  }

  try {
    const result = await generateQuiz({ ...input, userId: user.id, courseId: course.id });
    console.log(JSON.stringify({ scope: "quiz", msg: "created", quizId: result.quizId, count: result.count }));
    return NextResponse.json(result, { status: 201 });
  } catch (err) {
    if (err instanceof QuizError) return NextResponse.json({ error: err.message }, { status: 422 });
    console.error(JSON.stringify({ scope: "quiz", msg: "error", error: String(err) }));
    return NextResponse.json({ error: "Kuis gagal dibuat karena masalah di server model. Coba lagi." }, { status: 502 });
  }
}
