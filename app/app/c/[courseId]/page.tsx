import { ArrowLeft, FileUp } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Button } from "@/components/ui/button";
import { CourseSwatch, Skeleton } from "@/components/ui/misc";
import type { CourseColor } from "@/app/app/course-list";
import { getCourse } from "@/lib/dal";

// Placeholder workspace. Upload (Fase 3) dan chat (Fase 4) menyusul.
export default function CoursePage({ params }: PageProps<"/app/c/[courseId]">) {
  return (
    <Suspense fallback={<Skeleton className="h-10 w-80 max-w-full" />}>
      <CourseHeader params={params} />
    </Suspense>
  );
}

async function CourseHeader({ params }: { params: PageProps<"/app/c/[courseId]">["params"] }) {
  const { courseId } = await params;
  const course = await getCourse(courseId);
  if (!course) notFound();

  return (
    <div>
      <Link href="/app" className="inline-flex items-center gap-1.5 text-small text-ink-muted hover:text-ink">
        <ArrowLeft className="size-4" strokeWidth={1.5} /> Semua mata kuliah
      </Link>
      <div className="mt-6 flex items-center gap-3">
        <CourseSwatch color={course.color as CourseColor} />
        {course.code && <span className="font-mono text-meta text-ink-muted">{course.code}</span>}
      </div>
      <h1 className="mt-2 font-display text-h1 text-ink">{course.name}</h1>

      <div className="mt-10 max-w-[56ch] border-t border-rule pt-8">
        <p className="text-body text-ink-muted">
          Belum ada materi. Unggah PDF slide atau modul untuk mulai bertanya.
        </p>
        <Button className="mt-4" disabled title="Tersedia di Fase 3">
          <FileUp /> Unggah materi
        </Button>
      </div>
    </div>
  );
}
