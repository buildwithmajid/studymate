import { notFound } from "next/navigation";
import { Suspense } from "react";
import type { CourseColor } from "@/app/app/course-list";
import { Skeleton, type DocumentStatus } from "@/components/ui/misc";
import { llmEnabled } from "@/lib/ai/llm";
import { getChatMessages, getCourse, listChats, listDocuments, listFlashcards, listQuizzes } from "@/lib/dal";
import { relativeTime } from "@/lib/format";
import type { ChatMessage } from "./chat-panel";
import { Workspace } from "./workspace";

type Props = PageProps<"/app/c/[courseId]">;

export default function CoursePage({ params, searchParams }: Props) {
  return (
    <Suspense fallback={<WorkspaceSkeleton />}>
      <CourseWorkspace params={params} searchParams={searchParams} />
    </Suspense>
  );
}

async function CourseWorkspace({ params, searchParams }: Pick<Props, "params" | "searchParams">) {
  const { courseId } = await params;
  const { chat } = await searchParams;
  const course = await getCourse(courseId);
  if (!course) notFound();

  const chatId = typeof chat === "string" ? chat : null;
  const [documents, chats, quizzes, flashcards, rows] = await Promise.all([
    listDocuments(course.id),
    listChats(course.id),
    listQuizzes(course.id),
    listFlashcards(course.id),
    chatId ? getChatMessages(course.id, chatId) : Promise.resolve([]),
  ]);
  // Percakapan bukan milik user / tidak ada → tampilkan percakapan baru.
  const activeChatId = chatId && rows ? chatId : null;
  const now = new Date();
  const dueFlashcards = flashcards.filter((f) => f.nextReviewAt.getTime() <= now.getTime()).length;

  const messages: ChatMessage[] = (rows ?? []).map((m) => ({
    id: m.id,
    role: m.role as ChatMessage["role"],
    content: m.content,
    citations: m.citations,
    general: m.general,
    feedback: m.feedback,
    noAnswer: m.role === "assistant" && !m.general && m.citations.length === 0,
  }));

  return (
    <>
      <title>{`${course.name} · StudyMate`}</title>
      <Workspace
        course={{ id: course.id, name: course.name, code: course.code, color: course.color as CourseColor }}
        documents={documents.map((d) => ({
          id: d.id,
          title: d.title,
          status: d.status as DocumentStatus,
          error: d.error,
          pageCount: d.pageCount,
          sizeBytes: d.sizeBytes,
          keywordOnly: d.status === "ready" && !d.embeddingModel,
        }))}
        chats={chats.map((c) => ({ id: c.id, title: c.title, updatedLabel: relativeTime(c.updatedAt, now) }))}
        quizzes={quizzes.map((q) => ({
          id: q.id,
          title: q.title,
          bestLabel: q.best ? `Terbaik ${q.best.score}/${q.best.total} · ${q.attempts}× dikerjakan` : "Belum dikerjakan",
        }))}
        flashcardStats={{ total: flashcards.length, due: dueFlashcards }}
        activeChatId={activeChatId}
        messages={messages}
        llmEnabled={llmEnabled}
      />
    </>
  );
}

function WorkspaceSkeleton() {
  return (
    <div className="grid gap-8 lg:grid-cols-[260px_minmax(0,1fr)] lg:gap-10" aria-busy aria-label="Memuat">
      <div className="flex flex-col gap-3">
        <Skeleton className="h-4 w-40" />
        <Skeleton className="mt-4 h-8 w-52" />
        {[0, 1, 2].map((i) => (
          <Skeleton key={i} className="h-10" />
        ))}
      </div>
      <Skeleton className="h-40 max-w-[72ch]" />
    </div>
  );
}
