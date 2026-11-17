import { and, isNull } from "drizzle-orm";
import { NextResponse } from "next/server";
import { getSessionUser, isUuid, ownedDocument } from "@/lib/dal";
import { db, schema } from "@/lib/db";
import { storage } from "@/lib/storage";

/** File PDF untuk viewer. Hanya pemilik dokumen yang bisa mengambilnya. */
export async function GET(_request: Request, ctx: RouteContext<"/api/documents/[documentId]/file">) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Sesi berakhir. Masuk lagi." }, { status: 401 });

  const { documentId } = await ctx.params;
  if (!isUuid(documentId)) return NextResponse.json({ error: "Dokumen tidak ditemukan." }, { status: 404 });

  const [doc] = await db
    .select({ fileKey: schema.documents.fileKey, title: schema.documents.title })
    .from(schema.documents)
    .where(and(ownedDocument(documentId, user.id), isNull(schema.documents.deletedAt)))
    .limit(1);
  if (!doc) return NextResponse.json({ error: "Dokumen tidak ditemukan." }, { status: 404 });

  const data = await storage.get(doc.fileKey);
  return new Response(new Blob([data as BlobPart], { type: "application/pdf" }), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `inline; filename*=UTF-8''${encodeURIComponent(doc.title)}`,
      "Cache-Control": "private, max-age=3600",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
