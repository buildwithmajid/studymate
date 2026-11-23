import "server-only";
import { and, count, desc, eq, inArray, isNull } from "drizzle-orm";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { auth } from "@/lib/auth";
import { db, schema } from "@/lib/db";

/**
 * Data Access Layer. SEMUA akses data milik user lewat sini.
 * Aturan: setiap query difilter userId dari sesi — jangan pernah ambil data berdasarkan id saja.
 */

export type CurrentUser = { id: string; name: string; email: string };

/** Sesi saat ini atau null. Di-dedupe per request. */
export const getSessionUser = cache(async (): Promise<CurrentUser | null> => {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) return null;
  return { id: session.user.id, name: session.user.name, email: session.user.email };
});

/** Wajib login; kalau tidak, arahkan ke /login. */
export async function requireUser(): Promise<CurrentUser> {
  const user = await getSessionUser();
  if (!user) redirect("/login");
  return user;
}

export async function listCourses() {
  const user = await requireUser();
  const rows = await db
    .select()
    .from(schema.courses)
    .where(eq(schema.courses.userId, user.id))
    .orderBy(desc(schema.courses.updatedAt));

  if (rows.length === 0) return { active: [], archived: [] };

  // Hitung dokumen (belum dihapus) per mata kuliah sekali jalan.
  const docCounts = await db
    .select({ courseId: schema.documents.courseId, n: count() })
    .from(schema.documents)
    .where(
      and(
        eq(schema.documents.userId, user.id),
        inArray(schema.documents.courseId, rows.map((r) => r.id)),
        isNull(schema.documents.deletedAt),
      ),
    )
    .groupBy(schema.documents.courseId);

  const countMap = new Map(docCounts.map((d) => [d.courseId, d.n]));
  const withCount = rows.map((r) => ({ ...r, docCount: countMap.get(r.id) ?? 0 }));

  return {
    active: withCount.filter((c) => !c.archivedAt),
    archived: withCount.filter((c) => c.archivedAt),
  };
}

/** Mata kuliah milik user saat ini, atau null kalau tidak ada / milik orang lain. */
export async function getCourse(courseId: string) {
  const user = await requireUser();
  if (!isUuid(courseId)) return null;
  const [row] = await db
    .select()
    .from(schema.courses)
    .where(and(eq(schema.courses.id, courseId), eq(schema.courses.userId, user.id)))
    .limit(1);
  return row ?? null;
}

/** Untuk Route Handler: cek kepemilikan tanpa redirect. */
export async function findOwnedCourse(userId: string, courseId: string) {
  if (!isUuid(courseId)) return null;
  const [row] = await db.select().from(schema.courses).where(ownedCourse(courseId, userId)).limit(1);
  return row ?? null;
}

/** Dokumen (yang belum dihapus) di mata kuliah milik user saat ini, terbaru dulu. */
export async function listDocuments(courseId: string) {
  const user = await requireUser();
  if (!isUuid(courseId)) return [];
  return db
    .select({
      id: schema.documents.id,
      title: schema.documents.title,
      status: schema.documents.status,
      error: schema.documents.error,
      pageCount: schema.documents.pageCount,
      sizeBytes: schema.documents.sizeBytes,
      chunkCount: schema.documents.chunkCount,
      embeddingModel: schema.documents.embeddingModel,
      createdAt: schema.documents.createdAt,
    })
    .from(schema.documents)
    .where(
      and(
        eq(schema.documents.courseId, courseId),
        eq(schema.documents.userId, user.id),
        isNull(schema.documents.deletedAt),
      ),
    )
    .orderBy(desc(schema.documents.createdAt));
}

/** Percakapan di mata kuliah milik user saat ini, terbaru dulu. */
export async function listChats(courseId: string) {
  const user = await requireUser();
  if (!isUuid(courseId)) return [];
  return db
    .select({ id: schema.chats.id, title: schema.chats.title, updatedAt: schema.chats.updatedAt })
    .from(schema.chats)
    .where(and(eq(schema.chats.courseId, courseId), eq(schema.chats.userId, user.id)))
    .orderBy(desc(schema.chats.updatedAt))
    .limit(50);
}

/** Pesan dalam percakapan milik user (dan mata kuliah) saat ini; null kalau bukan miliknya. */
export async function getChatMessages(courseId: string, chatId: string) {
  const user = await requireUser();
  if (!isUuid(courseId) || !isUuid(chatId)) return null;
  const [chat] = await db
    .select({ id: schema.chats.id })
    .from(schema.chats)
    .where(and(eq(schema.chats.id, chatId), eq(schema.chats.courseId, courseId), eq(schema.chats.userId, user.id)))
    .limit(1);
  if (!chat) return null;
  return db
    .select({
      id: schema.messages.id,
      role: schema.messages.role,
      content: schema.messages.content,
      citations: schema.messages.citations,
      general: schema.messages.general,
      feedback: schema.messages.feedback,
    })
    .from(schema.messages)
    .where(eq(schema.messages.chatId, chatId))
    .orderBy(schema.messages.createdAt);
}

/** Kuis di mata kuliah milik user saat ini + skor terbaik. */
export async function listQuizzes(courseId: string) {
  const user = await requireUser();
  if (!isUuid(courseId)) return [];
  const quizzes = await db
    .select({ id: schema.quizzes.id, title: schema.quizzes.title, createdAt: schema.quizzes.createdAt })
    .from(schema.quizzes)
    .where(and(eq(schema.quizzes.courseId, courseId), eq(schema.quizzes.userId, user.id)))
    .orderBy(desc(schema.quizzes.createdAt))
    .limit(30);
  if (quizzes.length === 0) return [];
  const attempts = await db
    .select({ quizId: schema.quizAttempts.quizId, score: schema.quizAttempts.score, total: schema.quizAttempts.total })
    .from(schema.quizAttempts)
    .where(and(eq(schema.quizAttempts.userId, user.id), inArray(schema.quizAttempts.quizId, quizzes.map((q) => q.id))));
  return quizzes.map((q) => {
    const mine = attempts.filter((a) => a.quizId === q.id);
    const best = mine.sort((a, b) => b.score / b.total - a.score / a.total)[0];
    return { ...q, best: best ? { score: best.score, total: best.total } : null, attempts: mine.length };
  });
}

/** Kuis + soal (dengan kunci) milik user dan mata kuliah ini; null kalau bukan miliknya. */
export async function getQuiz(courseId: string, quizId: string) {
  const user = await requireUser();
  if (!isUuid(courseId) || !isUuid(quizId)) return null;
  const [quiz] = await db
    .select()
    .from(schema.quizzes)
    .where(and(eq(schema.quizzes.id, quizId), eq(schema.quizzes.courseId, courseId), eq(schema.quizzes.userId, user.id)))
    .limit(1);
  if (!quiz) return null;
  const questions = await db
    .select()
    .from(schema.quizQuestions)
    .where(eq(schema.quizQuestions.quizId, quiz.id))
    .orderBy(schema.quizQuestions.ordinal);
  return { quiz, questions };
}

/** Semua flashcard milik user di mata kuliah ini, urut yang jatuh tempo paling awal dulu. */
export async function listFlashcards(courseId: string) {
  const user = await requireUser();
  if (!isUuid(courseId)) return [];
  return db
    .select()
    .from(schema.flashcards)
    .where(and(eq(schema.flashcards.courseId, courseId), eq(schema.flashcards.userId, user.id)))
    .orderBy(schema.flashcards.nextReviewAt, desc(schema.flashcards.createdAt));
}

export const ownedDocument = (documentId: string, userId: string) =>
  and(eq(schema.documents.id, documentId), eq(schema.documents.userId, userId));

export function isUuid(value: string) {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value);
}

// Diekspor untuk server actions agar filter kepemilikan seragam.
export const ownedCourse = (courseId: string, userId: string) =>
  and(eq(schema.courses.id, courseId), eq(schema.courses.userId, userId));
