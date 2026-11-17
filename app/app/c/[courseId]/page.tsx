import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import type { CourseColor } from "@/app/app/course-list";
import { CourseSwatch, Skeleton, type DocumentStatus } from "@/components/ui/misc";
import { getCourse, listDocuments } from "@/lib/dal";
import { DocumentPanel, DocumentPanelSkeleton } from "./document-panel";

type Params = PageProps<"/app/c/[courseId]">["params"];

export default function CoursePage({ params }: PageProps<"/app/c/[courseId]">) {
  return (
    <Suspense
      fallback={
        <div>
          <Skeleton className="h-4 w-40" />
          <Skeleton className="mt-8 h-10 w-80 max-w-full" />
          <div className="mt-10">
            <DocumentPanelSkeleton />
          </div>
        </div>
      }
    >
      <CourseWorkspace params={params} />
    </Suspense>
  );
}

async function CourseWorkspace({ params }: { params: Params }) {
  const { courseId } = await params;
  const course = await getCourse(courseId);
  if (!course) notFound();
  const documents = await listDocuments(course.id);

  return (
    <div>
      <title>{`${course.name} · StudyMate`}</title>
      <Link href="/app" className="inline-flex items-center gap-1.5 text-small text-ink-muted hover:text-ink">
        <ArrowLeft className="size-4" strokeWidth={1.5} /> Semua mata kuliah
      </Link>
      <div className="mt-6 flex items-center gap-3">
        <CourseSwatch color={course.color as CourseColor} />
        {course.code && <span className="font-mono text-meta text-ink-muted">{course.code}</span>}
      </div>
      <h1 className="mt-2 font-display text-h1 text-ink">{course.name}</h1>

      <div className="mt-10">
        <DocumentPanel
          courseId={course.id}
          courseName={course.name}
          documents={documents.map((d) => ({
            id: d.id,
            title: d.title,
            status: d.status as DocumentStatus,
            error: d.error,
            pageCount: d.pageCount,
            sizeBytes: d.sizeBytes,
            keywordOnly: d.status === "ready" && !d.embeddingModel,
          }))}
        />
      </div>
    </div>
  );
}
