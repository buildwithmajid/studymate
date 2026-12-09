"use server";

import { and, eq, inArray, isNotNull, isNull } from "drizzle-orm";
import { refresh } from "next/cache";
import { after } from "next/server";
import { isUuid, ownedDocument, requireUser } from "@/lib/dal";
import { db, schema } from "@/lib/db";
import { processDocument } from "@/lib/rag/ingest";
import { enqueueDocument } from "@/lib/rag/queue";

type Result = { ok: true } | { ok: false; error: string };
const notFound: Result = { ok: false, error: "Dokumen tidak ditemukan." };

/** Hapus lunak; bisa diurungkan. File & chunk dibersihkan nanti oleh proses pembersihan. */
export async function deleteDocument(documentId: string): Promise<Result> {
  const user = await requireUser();
  if (!isUuid(documentId)) return notFound;
  const rows = await db
    .update(schema.documents)
    .set({ deletedAt: new Date() })
    .where(and(ownedDocument(documentId, user.id), isNull(schema.documents.deletedAt)))
    .returning({ id: schema.documents.id });
  if (rows.length === 0) return notFound;
  refresh();
  return { ok: true };
}

export async function restoreDocument(documentId: string): Promise<Result> {
  const user = await requireUser();
  if (!isUuid(documentId)) return notFound;
  const rows = await db
    .update(schema.documents)
    .set({ deletedAt: null })
    .where(and(ownedDocument(documentId, user.id), isNotNull(schema.documents.deletedAt)))
    .returning({ id: schema.documents.id });
  if (rows.length === 0) return notFound;
  refresh();
  return { ok: true };
}

/** Nilai jawaban: 1 membantu, -1 tidak, null hapus nilai. Hanya pesan di percakapan milik user. */
export async function setFeedback(messageId: string, value: 1 | -1 | null): Promise<Result> {
  const user = await requireUser();
  if (!isUuid(messageId) || ![1, -1, null].includes(value)) return { ok: false, error: "Pesan tidak ditemukan." };
  const owned = db
    .select({ id: schema.chats.id })
    .from(schema.chats)
    .where(eq(schema.chats.userId, user.id));
  const rows = await db
    .update(schema.messages)
    .set({ feedback: value })
    .where(
      and(
        eq(schema.messages.id, messageId),
        eq(schema.messages.role, "assistant"),
        inArray(schema.messages.chatId, owned),
      ),
    )
    .returning({ id: schema.messages.id });
  if (rows.length === 0) return { ok: false, error: "Pesan tidak ditemukan." };
  return { ok: true };
}

export async function retryDocument(documentId: string): Promise<Result> {
  const user = await requireUser();
  if (!isUuid(documentId)) return notFound;
  const rows = await db
    .update(schema.documents)
    .set({ status: "queued", error: null })
    .where(
      and(ownedDocument(documentId, user.id), isNull(schema.documents.deletedAt), eq(schema.documents.status, "failed")),
    )
    .returning({ id: schema.documents.id });
  if (rows.length === 0) return notFound;
  if (process.env.VERCEL) {
    after(async () => {
      await processDocument(documentId);
    });
  } else {
    enqueueDocument(documentId);
  }
  refresh();
  return { ok: true };
}

export async function deleteChat(chatId: string): Promise<Result> {
  const user = await requireUser();
  if (!isUuid(chatId)) return { ok: false, error: "Percakapan tidak ditemukan." };
  const rows = await db
    .delete(schema.chats)
    .where(and(eq(schema.chats.id, chatId), eq(schema.chats.userId, user.id)))
    .returning({ id: schema.chats.id });
  if (rows.length === 0) return { ok: false, error: "Percakapan tidak ditemukan." };
  refresh();
  return { ok: true };
}

export async function deleteQuiz(quizId: string): Promise<Result> {
  const user = await requireUser();
  if (!isUuid(quizId)) return { ok: false, error: "Kuis tidak ditemukan." };
  const rows = await db
    .delete(schema.quizzes)
    .where(and(eq(schema.quizzes.id, quizId), eq(schema.quizzes.userId, user.id)))
    .returning({ id: schema.quizzes.id });
  if (rows.length === 0) return { ok: false, error: "Kuis tidak ditemukan." };
  refresh();
  return { ok: true };
}
