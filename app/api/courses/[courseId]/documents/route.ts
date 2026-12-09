import { and, eq, isNull } from "drizzle-orm";
import { after, NextResponse } from "next/server";
import { findOwnedCourse, getSessionUser } from "@/lib/dal";
import { db, schema } from "@/lib/db";
import { processDocument } from "@/lib/rag/ingest";
import { enqueueDocument } from "@/lib/rag/queue";
import { storage } from "@/lib/storage";
import { MAX_DOCUMENTS_PER_COURSE, MIME_BY_KIND, checkUploadFile, detectUploadKind } from "@/lib/upload-rules";

export const maxDuration = 60;

const error = (message: string, status: number) => NextResponse.json({ error: message }, { status });

/** Unggah satu PDF ke mata kuliah. Satu file per request supaya progres per file bisa dilacak klien. */
export async function POST(request: Request, ctx: RouteContext<"/api/courses/[courseId]/documents">) {
  const user = await getSessionUser();
  if (!user) return error("Sesi berakhir. Masuk lagi.", 401);

  const { courseId } = await ctx.params;
  const course = await findOwnedCourse(user.id, courseId);
  if (!course || course.archivedAt) return error("Mata kuliah tidak ditemukan.", 404);

  let file: File | null = null;
  try {
    const form = await request.formData();
    const value = form.get("file");
    file = value instanceof File ? value : null;
  } catch {
    return error("Unggahan tidak terbaca. Coba lagi.", 400);
  }
  if (!file) return error("Tidak ada file yang dikirim.", 400);

  const rule = checkUploadFile(file);
  if (rule) return error(rule, 400);
  const kind = detectUploadKind(file.name)!;

  const bytes = new Uint8Array(await file.arrayBuffer());
  // Cek magic bytes, bukan hanya ekstensi: PDF diawali "%PDF-", PPTX/DOCX adalah ZIP ("PK\x03\x04").
  if (kind === "pdf") {
    if (new TextDecoder().decode(bytes.subarray(0, 5)) !== "%PDF-") {
      return error(`${file.name}: isinya bukan PDF walaupun berekstensi .pdf.`, 400);
    }
  } else {
    const isZip = bytes[0] === 0x50 && bytes[1] === 0x4b && bytes[2] === 0x03 && bytes[3] === 0x04;
    if (!isZip) {
      return error(`${file.name}: isinya bukan file ${kind.toUpperCase()} yang valid.`, 400);
    }
  }

  const count = await db.$count(
    schema.documents,
    and(eq(schema.documents.courseId, course.id), isNull(schema.documents.deletedAt)),
  );
  if (count >= MAX_DOCUMENTS_PER_COURSE) {
    return error(`Maksimal ${MAX_DOCUMENTS_PER_COURSE} dokumen per mata kuliah.`, 400);
  }

  const id = crypto.randomUUID();
  const fileKey = `${user.id}/${id}.${kind}`;
  await storage.put(fileKey, bytes);

  const title = file.name.replace(/\s+/g, " ").trim().slice(0, 200);
  const [doc] = await db
    .insert(schema.documents)
    .values({
      id,
      courseId: course.id,
      userId: user.id,
      title,
      fileKey,
      mime: MIME_BY_KIND[kind],
      sizeBytes: file.size,
    })
    .returning({ id: schema.documents.id, title: schema.documents.title, status: schema.documents.status });

  // Sentuh mata kuliah supaya naik ke atas di beranda.
  await db.update(schema.courses).set({ updatedAt: new Date() }).where(eq(schema.courses.id, course.id));

  // Di Vercel serverless pakai after() agar fungsi tetap hidup sampai ekstraksi selesai.
  if (process.env.VERCEL) {
    after(async () => {
      await processDocument(id);
    });
  } else {
    enqueueDocument(id);
  }
  return NextResponse.json({ document: doc }, { status: 201 });
}
