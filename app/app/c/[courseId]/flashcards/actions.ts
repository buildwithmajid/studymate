"use server";

import { and, eq, inArray } from "drizzle-orm";
import { refresh } from "next/cache";
import { z } from "zod";
import { findOwnedCourse, isUuid, requireUser } from "@/lib/dal";
import { db, schema } from "@/lib/db";
import { nextReview, type ReviewRating } from "@/lib/flashcards/srs";

type Result = { ok: true; added?: number } | { ok: false; error: string };

const cardSchema = z.object({
  courseId: z.uuid(),
  front: z.string().trim().min(2, "Tulis pertanyaan atau istilah di sisi depan.").max(500),
  back: z.string().trim().min(1, "Tulis jawaban di sisi belakang.").max(2000),
});

export async function createFlashcard(input: z.input<typeof cardSchema>): Promise<Result> {
  const user = await requireUser();
  const parsed = cardSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]!.message };

  const course = await findOwnedCourse(user.id, parsed.data.courseId);
  if (!course) return { ok: false, error: "Mata kuliah tidak ditemukan." };

  await db.insert(schema.flashcards).values({
    courseId: course.id,
    userId: user.id,
    front: parsed.data.front,
    back: parsed.data.back,
    citation: null,
  });
  refresh();
  return { ok: true, added: 1 };
}

/**
 * Impor semua soal kuis yang ada di mata kuliah ini menjadi flashcard (0 biaya LLM).
 * Soal yang sisi depannya sudah ada dilewati agar tidak duplikat.
 */
export async function importFlashcardsFromQuizzes(courseId: string): Promise<Result> {
  const user = await requireUser();
  const course = await findOwnedCourse(user.id, courseId);
  if (!course) return { ok: false, error: "Mata kuliah tidak ditemukan." };

  const quizzes = await db
    .select({ id: schema.quizzes.id })
    .from(schema.quizzes)
    .where(and(eq(schema.quizzes.courseId, course.id), eq(schema.quizzes.userId, user.id)));
  if (quizzes.length === 0) {
    return { ok: false, error: "Belum ada kuis di mata kuliah ini. Buat kuis dulu atau tambah kartu manual." };
  }

  const questions = await db
    .select()
    .from(schema.quizQuestions)
    .where(inArray(schema.quizQuestions.quizId, quizzes.map((q) => q.id)));

  const existing = await db
    .select({ front: schema.flashcards.front })
    .from(schema.flashcards)
    .where(and(eq(schema.flashcards.courseId, course.id), eq(schema.flashcards.userId, user.id)));
  const seen = new Set(existing.map((e) => e.front.trim().toLowerCase()));

  const toInsert = questions
    .filter((q) => !seen.has(q.prompt.trim().toLowerCase()))
    .map((q) => {
      seen.add(q.prompt.trim().toLowerCase());
      const answerText = q.type === "mcq" && q.answerIndex !== null ? (q.options[q.answerIndex] ?? q.answer) : q.answer;
      return {
        courseId: course.id,
        userId: user.id,
        front: q.prompt.trim(),
        back: `${answerText}\n\n${q.explanation}`.trim(),
        citation: q.citation,
      };
    });

  if (toInsert.length === 0) {
    return { ok: false, error: "Semua soal kuis sudah masuk ke dek flashcard." };
  }

  await db.insert(schema.flashcards).values(toInsert);
  refresh();
  return { ok: true, added: toInsert.length };
}

export async function reviewFlashcard(cardId: string, rating: ReviewRating): Promise<Result> {
  const user = await requireUser();
  if (!isUuid(cardId) || !["again", "hard", "good", "easy"].includes(rating)) {
    return { ok: false, error: "Kartu tidak ditemukan." };
  }
  const [card] = await db
    .select()
    .from(schema.flashcards)
    .where(and(eq(schema.flashcards.id, cardId), eq(schema.flashcards.userId, user.id)))
    .limit(1);
  if (!card) return { ok: false, error: "Kartu tidak ditemukan." };

  const next = nextReview(
    { repetitions: card.repetitions, intervalDays: card.intervalDays, easeFactor: card.easeFactor },
    rating,
  );
  await db
    .update(schema.flashcards)
    .set({
      repetitions: next.repetitions,
      intervalDays: next.intervalDays,
      easeFactor: next.easeFactor,
      nextReviewAt: next.nextReviewAt,
    })
    .where(eq(schema.flashcards.id, card.id));
  refresh();
  return { ok: true };
}

export async function deleteFlashcard(cardId: string): Promise<Result> {
  const user = await requireUser();
  if (!isUuid(cardId)) return { ok: false, error: "Kartu tidak ditemukan." };
  const rows = await db
    .delete(schema.flashcards)
    .where(and(eq(schema.flashcards.id, cardId), eq(schema.flashcards.userId, user.id)))
    .returning({ id: schema.flashcards.id });
  if (rows.length === 0) return { ok: false, error: "Kartu tidak ditemukan." };
  refresh();
  return { ok: true };
}
