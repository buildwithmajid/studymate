"use server";

import { and, desc, eq, isNotNull, isNull } from "drizzle-orm";
import { refresh } from "next/cache";
import { z } from "zod";
import { courseColors } from "@/components/ui/misc";
import { requireUser, isUuid, ownedCourse } from "@/lib/dal";
import { db, schema } from "@/lib/db";

export type ActionResult =
  | { ok: true; id?: string }
  | { ok: false; error?: string; fieldErrors?: Partial<Record<"name" | "code" | "color", string>> };

const colorKeys = Object.keys(courseColors) as [keyof typeof courseColors, ...(keyof typeof courseColors)[]];

const courseInput = z.object({
  name: z.string().trim().min(1, "Isi nama mata kuliah.").max(80, "Maksimal 80 karakter."),
  code: z
    .string()
    .trim()
    .max(16, "Kode maksimal 16 karakter.")
    .transform((v) => (v ? v.toUpperCase() : null)),
  color: z.enum(colorKeys, "Pilih warna label."),
});

export type CourseInput = z.input<typeof courseInput>;

function invalid(error: z.ZodError): ActionResult {
  const fieldErrors: Partial<Record<"name" | "code" | "color", string>> = {};
  for (const issue of error.issues) {
    const key = issue.path[0] as "name" | "code" | "color";
    fieldErrors[key] ??= issue.message;
  }
  return { ok: false, fieldErrors };
}

const MAX_ACTIVE_COURSES = 50;

export async function createCourse(input: CourseInput): Promise<ActionResult> {
  const user = await requireUser();
  const parsed = courseInput.safeParse(input);
  if (!parsed.success) return invalid(parsed.error);

  const active = await db.$count(
    schema.courses,
    and(eq(schema.courses.userId, user.id), isNull(schema.courses.archivedAt)),
  );
  if (active >= MAX_ACTIVE_COURSES) {
    return { ok: false, error: `Maksimal ${MAX_ACTIVE_COURSES} mata kuliah aktif. Arsipkan yang sudah selesai.` };
  }

  const [row] = await db
    .insert(schema.courses)
    .values({ userId: user.id, ...parsed.data })
    .returning({ id: schema.courses.id });
  refresh();
  return { ok: true, id: row?.id };
}

export async function updateCourse(courseId: string, input: CourseInput): Promise<ActionResult> {
  const user = await requireUser();
  if (!isUuid(courseId)) return { ok: false, error: "Mata kuliah tidak ditemukan." };
  const parsed = courseInput.safeParse(input);
  if (!parsed.success) return invalid(parsed.error);

  const updated = await db
    .update(schema.courses)
    .set(parsed.data)
    .where(ownedCourse(courseId, user.id))
    .returning({ id: schema.courses.id });
  if (updated.length === 0) return { ok: false, error: "Mata kuliah tidak ditemukan." };
  refresh();
  return { ok: true };
}

export async function archiveCourse(courseId: string): Promise<ActionResult> {
  return setArchived(courseId, true);
}

export async function restoreCourse(courseId: string): Promise<ActionResult> {
  return setArchived(courseId, false);
}

async function setArchived(courseId: string, archived: boolean): Promise<ActionResult> {
  const user = await requireUser();
  if (!isUuid(courseId)) return { ok: false, error: "Mata kuliah tidak ditemukan." };

  const updated = await db
    .update(schema.courses)
    .set({ archivedAt: archived ? new Date() : null })
    .where(
      and(
        ownedCourse(courseId, user.id),
        archived ? isNull(schema.courses.archivedAt) : isNotNull(schema.courses.archivedAt),
      ),
    )
    .returning({ id: schema.courses.id });
  if (updated.length === 0) return { ok: false, error: "Mata kuliah tidak ditemukan." };
  refresh();
  return { ok: true };
}

/** Data ringan untuk command palette: mata kuliah aktif milik user. */
export async function paletteCourses() {
  const user = await requireUser();
  return db
    .select({ id: schema.courses.id, name: schema.courses.name, code: schema.courses.code })
    .from(schema.courses)
    .where(and(eq(schema.courses.userId, user.id), isNull(schema.courses.archivedAt)))
    .orderBy(desc(schema.courses.updatedAt))
    .limit(50);
}
