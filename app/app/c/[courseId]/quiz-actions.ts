"use server";

import { and, eq, isNull } from "drizzle-orm";
import { refresh } from "next/cache";
import { z } from "zod";
import { isUuid, ownedDocument, requireUser } from "@/lib/dal";
import { db, schema } from "@/lib/db";
import type { QuizAnswer, StoredCitation } from "@/lib/db/schema";
import { gradeShort } from "@/lib/quiz/grade";

/** Ringkasan tersimpan untuk dokumen milik user, atau null. */
export async function getSummary(documentId: string): Promise<{ content: string; createdAt: string } | null> {
  const user = await requireUser();
  if (!isUuid(documentId)) return null;
  const [doc] = await db
    .select({ id: schema.documents.id })
    .from(schema.documents)
    .where(and(ownedDocument(documentId, user.id), isNull(schema.documents.deletedAt)))
    .limit(1);
  if (!doc) return null;
  const [row] = await db
    .select({ content: schema.summaries.content, createdAt: schema.summaries.createdAt })
    .from(schema.summaries)
    .where(eq(schema.summaries.documentId, doc.id))
    .limit(1);
  return row ? { content: row.content, createdAt: row.createdAt.toISOString() } : null;
}

export type GradedAnswer = {
  questionId: string;
  given: string;
  result: "correct" | "wrong" | "unsure";
  /** Kunci dan pembahasan baru dikirim ke klien setelah jawaban dinilai. */
  answerIndex: number | null;
  answer: string;
  explanation: string;
  citation: StoredCitation;
};

const submission = z.object({
  quizId: z.uuid(),
  answers: z.array(z.object({ questionId: z.uuid(), given: z.string().max(500) })).max(50),
});

/**
 * Nilai jawaban di server (kunci tidak dipercaya dari klien) dan simpan percobaan.
 * Isian yang tidak cocok otomatis bernilai "unsure" — dihitung salah sampai mahasiswa menilai sendiri.
 */
export async function submitAttempt(input: z.input<typeof submission>) {
  const user = await requireUser();
  const parsed = submission.safeParse(input);
  if (!parsed.success) return { ok: false as const, error: "Jawaban tidak valid." };

  const [quiz] = await db
    .select({ id: schema.quizzes.id })
    .from(schema.quizzes)
    .where(and(eq(schema.quizzes.id, parsed.data.quizId), eq(schema.quizzes.userId, user.id)))
    .limit(1);
  if (!quiz) return { ok: false as const, error: "Kuis tidak ditemukan." };

  const questions = await db.select().from(schema.quizQuestions).where(eq(schema.quizQuestions.quizId, quiz.id));
  const given = new Map(parsed.data.answers.map((a) => [a.questionId, a.given]));

  const graded: GradedAnswer[] = questions
    .sort((a, b) => a.ordinal - b.ordinal)
    .map((q) => {
      const g = (given.get(q.id) ?? "").trim();
      const result: GradedAnswer["result"] = !g
        ? "wrong"
        : q.type === "mcq"
          ? Number(g) === q.answerIndex
            ? "correct"
            : "wrong"
          : gradeShort(g, q.answer) === "correct"
            ? "correct"
            : "unsure";
      return { questionId: q.id, given: g, result, answerIndex: q.answerIndex, answer: q.answer, explanation: q.explanation, citation: q.citation };
    });

  const answers: QuizAnswer[] = graded.map((a) => ({ questionId: a.questionId, given: a.given, correct: a.result === "correct" }));
  const [attempt] = await db
    .insert(schema.quizAttempts)
    .values({ quizId: quiz.id, userId: user.id, answers, score: answers.filter((a) => a.correct).length, total: answers.length })
    .returning({ id: schema.quizAttempts.id });
  refresh();
  return { ok: true as const, attemptId: attempt!.id, graded };
}

/** Mahasiswa menilai sendiri jawaban isian yang tidak bisa dinilai otomatis. */
export async function selfMark(attemptId: string, questionId: string, correct: boolean) {
  const user = await requireUser();
  if (!isUuid(attemptId) || !isUuid(questionId)) return { ok: false as const };
  const [attempt] = await db
    .select()
    .from(schema.quizAttempts)
    .where(and(eq(schema.quizAttempts.id, attemptId), eq(schema.quizAttempts.userId, user.id)))
    .limit(1);
  if (!attempt) return { ok: false as const };

  // Hanya soal isian yang boleh dinilai sendiri.
  const [question] = await db
    .select({ type: schema.quizQuestions.type })
    .from(schema.quizQuestions)
    .where(and(eq(schema.quizQuestions.id, questionId), eq(schema.quizQuestions.quizId, attempt.quizId)))
    .limit(1);
  if (question?.type !== "short") return { ok: false as const };

  const answers = attempt.answers.map((a) => (a.questionId === questionId ? { ...a, correct } : a));
  await db
    .update(schema.quizAttempts)
    .set({ answers, score: answers.filter((a) => a.correct).length })
    .where(eq(schema.quizAttempts.id, attempt.id));
  refresh();
  return { ok: true as const };
}
