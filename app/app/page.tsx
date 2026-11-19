import type { Metadata } from "next";
import { Suspense } from "react";
import { Skeleton } from "@/components/ui/misc";
import { listCourses } from "@/lib/dal";
import { relativeTime } from "@/lib/format";
import { CourseList, type CourseColor, type CourseItem } from "./course-list";

export const metadata: Metadata = { title: "Mata kuliah" };

export default function AppHome() {
  return (
    <Suspense fallback={<CoursesSkeleton />}>
      <Courses />
    </Suspense>
  );
}

async function Courses() {
  const { active, archived } = await listCourses();
  const now = new Date();
  const toItem = (c: (typeof active)[number]): CourseItem => ({
    id: c.id,
    name: c.name,
    code: c.code,
    color: c.color as CourseColor,
    archived: Boolean(c.archivedAt),
    docCount: c.docCount,
    activity:
      c.updatedAt.getTime() - c.createdAt.getTime() > 1000
        ? `Diubah ${relativeTime(c.updatedAt, now)}`
        : `Dibuat ${relativeTime(c.createdAt, now)}`,
  });
  return (
    <div className="mx-auto max-w-[1120px]">
      <CourseList courses={[...active, ...archived].map(toItem)} />
    </div>
  );
}

function CoursesSkeleton() {
  return (
    <div aria-busy aria-label="Memuat mata kuliah">
      <Skeleton className="h-8 w-48" />
      <Skeleton className="mt-2 h-3 w-20" />
      <div className="mt-8 flex flex-col divide-y divide-rule border-y border-rule">
        {[0, 1, 2].map((i) => (
          <div key={i} className="flex items-center gap-3 py-4">
            <Skeleton className="h-4 w-[3px]" />
            <Skeleton className="h-3 w-14" />
            <Skeleton className="h-5 w-64 max-w-[60%]" />
          </div>
        ))}
      </div>
    </div>
  );
}
