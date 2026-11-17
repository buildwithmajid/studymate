import "server-only";
import { and, desc, eq } from "drizzle-orm";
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
  return {
    active: rows.filter((c) => !c.archivedAt),
    archived: rows.filter((c) => c.archivedAt),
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

export function isUuid(value: string) {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value);
}

// Diekspor untuk server actions agar filter kepemilikan seragam.
export const ownedCourse = (courseId: string, userId: string) =>
  and(eq(schema.courses.id, courseId), eq(schema.courses.userId, userId));
