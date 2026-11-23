"use server";

import { and, eq, isNull } from "drizzle-orm";
import { refresh } from "next/cache";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { auth } from "@/lib/auth";
import { requireUser } from "@/lib/dal";
import { db, schema } from "@/lib/db";

export type ProfileResult = { ok: true } | { ok: false; error: string };

const profileSchema = z.object({
  name: z.string().trim().min(1, "Isi nama kamu.").max(80, "Nama terlalu panjang."),
});

export async function updateProfile(input: z.input<typeof profileSchema>): Promise<ProfileResult> {
  const user = await requireUser();
  const parsed = profileSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]!.message };

  await db.update(schema.user).set({ name: parsed.data.name }).where(eq(schema.user.id, user.id));
  refresh();
  return { ok: true };
}

/**
 * Hapus akun permanen: semua data milik user (courses → documents → chunks, chats → messages,
 * quizzes → quiz_questions → quiz_attempts, summaries, sessions, accounts) dihapus cascade.
 * File di storage TIDAK dihapus di sini (TODO: tambahkan saat pindah ke S3/R2).
 */
export async function deleteAccount(confirmName: string): Promise<ProfileResult> {
  const user = await requireUser();
  const trimmed = confirmName.trim();
  if (trimmed !== user.name) {
    return { ok: false, error: "Nama tidak cocok. Ketik nama akunmu persis untuk konfirmasi." };
  }

  // Hapus user → cascade menghapus semua data terkait.
  await db.delete(schema.user).where(eq(schema.user.id, user.id));
  // Hapus sesi di cookie.
  await auth.api.signOut({ headers: await headers() }).catch(() => {});
  redirect("/");
}

/** Statistik ringan untuk halaman pengaturan. */
export async function getAccountStats() {
  const user = await requireUser();
  const [courseCount, docCount, chatCount, quizCount] = await Promise.all([
    db.$count(schema.courses, eq(schema.courses.userId, user.id)),
    db.$count(schema.documents, and(eq(schema.documents.userId, user.id), isNull(schema.documents.deletedAt))),
    db.$count(schema.chats, eq(schema.chats.userId, user.id)),
    db.$count(schema.quizzes, eq(schema.quizzes.userId, user.id)),
  ]);
  return { courseCount, docCount, chatCount, quizCount };
}
