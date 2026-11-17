"use client";

import { ArrowLeft, Plus } from "lucide-react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useCallback, useMemo, useState } from "react";
import type { CourseColor } from "@/app/app/course-list";
import { CourseSwatch } from "@/components/ui/misc";
import type { ViewerTarget } from "@/components/workspace/pdf-viewer";
import type { StoredCitation } from "@/lib/db/schema";
import { cn } from "@/lib/cn";
import { ChatPanel, type ChatMessage } from "./chat-panel";
import { CreateQuizDialog } from "./create-quiz-dialog";
import { SummaryPanel } from "./summary-panel";
import { DocumentList, DragOverlay, UploadDropzone, usePollWhileBusy, useUploads, type DocItem } from "./document-panel";

// pdf.js butuh window; jangan dirender di server.
const PdfViewer = dynamic(() => import("@/components/workspace/pdf-viewer"), {
  ssr: false,
  loading: () => <p className="p-4 font-mono text-meta text-ink-muted">Membuka viewer…</p>,
});

export type ChatSummary = { id: string; title: string; updatedLabel: string };
export type QuizSummary = { id: string; title: string; bestLabel: string };

export function Workspace({
  course,
  documents,
  chats,
  quizzes,
  activeChatId,
  messages,
  llmEnabled,
}: {
  course: { id: string; name: string; code: string | null; color: CourseColor };
  documents: DocItem[];
  chats: ChatSummary[];
  quizzes: QuizSummary[];
  activeChatId: string | null;
  messages: ChatMessage[];
  llmEnabled: boolean;
}) {
  const uploads = useUploads(course.id);
  usePollWhileBusy(documents);
  const [deselected, setDeselected] = useState<Set<string>>(new Set());
  const [viewer, setViewer] = useState<ViewerTarget | null>(null);
  const [summaryDocId, setSummaryDocId] = useState<string | null>(null);
  const [quizDialog, setQuizDialog] = useState(0); // 0 = tertutup; angka baru = buka dengan state segar

  const ready = useMemo(() => documents.filter((d) => d.status === "ready"), [documents]);
  const selected = useMemo(() => new Set(ready.filter((d) => !deselected.has(d.id)).map((d) => d.id)), [ready, deselected]);
  // Semua dokumen siap terpilih → kirim undefined (server memakai semua, termasuk yang baru siap).
  const documentIds = selected.size === ready.length ? undefined : [...selected];

  const toggle = (id: string) =>
    setDeselected((s) => {
      const next = new Set(s);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  const openCitation = useCallback(
    (c: StoredCitation) =>
      setViewer({ documentId: c.documentId, title: c.documentTitle, page: c.page, quote: c.quote, nonce: Date.now() }),
    [],
  );
  const openDocument = (d: DocItem) => setViewer({ documentId: d.id, title: d.title, page: 1, nonce: Date.now() });

  const empty = documents.length === 0 && uploads.uploads.length === 0;
  const summaryDoc = ready.find((d) => d.id === summaryDocId) ?? null;
  const summarizeSelected = () => {
    const first = ready.find((d) => selected.has(d.id)) ?? ready[0];
    if (first) setSummaryDocId(first.id);
  };

  return (
    <div
      className={cn(
        "grid gap-8 lg:grid-cols-[260px_minmax(0,1fr)] lg:gap-10",
        viewer && "xl:grid-cols-[260px_minmax(0,1fr)_minmax(0,1fr)]",
      )}
    >
      {uploads.input}

      <aside className="flex flex-col gap-8 lg:sticky lg:top-6 lg:-mx-2 lg:max-h-[calc(100dvh-7rem)] lg:self-start lg:overflow-y-auto lg:overflow-x-hidden lg:px-2">
        <div>
          <Link href="/app" className="inline-flex items-center gap-1.5 text-small text-ink-muted hover:text-ink">
            <ArrowLeft className="size-4" strokeWidth={1.5} /> Semua mata kuliah
          </Link>
          <div className="mt-5 flex items-center gap-2.5">
            <CourseSwatch color={course.color} />
            {course.code && <span className="font-mono text-meta text-ink-muted">{course.code}</span>}
          </div>
          <h1 className="mt-1 font-display text-h2 text-ink">{course.name}</h1>
        </div>

        <DocumentList
          documents={documents}
          uploads={uploads.uploads}
          selected={selected}
          onToggle={toggle}
          onOpen={openDocument}
          onPick={uploads.openPicker}
          onDismissUpload={uploads.dismiss}
          onSummarize={(d) => setSummaryDocId(d.id)}
        />

        {!empty && (
          <nav aria-label="Percakapan">
            <div className="flex items-center justify-between">
              <h2 className="font-mono text-meta text-ink-muted">Percakapan</h2>
              <Link
                href={`/app/c/${course.id}`}
                className="inline-flex h-7 items-center gap-1.5 rounded-sm px-2.5 text-small font-medium text-ink hover:bg-ink/5"
              >
                <Plus className="size-4" strokeWidth={1.5} /> Baru
              </Link>
            </div>
            <ul className="mt-1 border-t border-rule">
              {chats.map((c) => (
                <li key={c.id}>
                  <Link
                    href={`/app/c/${course.id}?chat=${c.id}`}
                    scroll={false}
                    aria-current={c.id === activeChatId ? "page" : undefined}
                    className="-mx-2 flex flex-col rounded-sm px-2 py-2 hover:bg-ink/[0.03] aria-[current=page]:bg-ink/[0.05]"
                  >
                    <span className="truncate text-ui text-ink">{c.title}</span>
                    <span className="font-mono text-meta text-ink-muted">{c.updatedLabel}</span>
                  </Link>
                </li>
              ))}
            </ul>
            {chats.length === 0 && <p className="mt-3 text-small text-ink-muted">Belum ada percakapan.</p>}
          </nav>
        )}

        {ready.length > 0 && (
          <section aria-label="Kuis">
            <div className="flex items-center justify-between">
              <h2 className="font-mono text-meta text-ink-muted">Kuis</h2>
              <button
                type="button"
                onClick={() => setQuizDialog(Date.now())}
                className="inline-flex h-7 items-center gap-1.5 rounded-sm px-2.5 text-small font-medium text-ink hover:bg-ink/5"
              >
                <Plus className="size-4" strokeWidth={1.5} /> Buat
              </button>
            </div>
            <ul className="mt-1 border-t border-rule">
              {quizzes.map((q) => (
                <li key={q.id}>
                  <Link
                    href={`/app/c/${course.id}/quiz/${q.id}`}
                    className="-mx-2 flex flex-col rounded-sm px-2 py-2 hover:bg-ink/[0.03]"
                  >
                    <span className="truncate text-ui text-ink">{q.title}</span>
                    <span className="font-mono text-meta text-ink-muted">{q.bestLabel}</span>
                  </Link>
                </li>
              ))}
            </ul>
            {quizzes.length === 0 && <p className="mt-3 text-small text-ink-muted">Belum ada kuis.</p>}
          </section>
        )}
      </aside>

      <main className="min-w-0">
        {empty ? (
          <UploadDropzone courseName={course.name} onPick={uploads.openPicker} />
        ) : summaryDoc ? (
          <SummaryPanel
            key={summaryDoc.id}
            document={summaryDoc}
            enabled={llmEnabled}
            onBack={() => setSummaryDocId(null)}
            onOpenPage={(page) => setViewer({ documentId: summaryDoc.id, title: summaryDoc.title, page, nonce: Date.now() })}
          />
        ) : (
          <ChatPanel
            key={activeChatId ?? "new"}
            courseId={course.id}
            courseName={course.name}
            chatId={activeChatId}
            initialMessages={messages}
            documentIds={documentIds}
            enabled={llmEnabled && ready.length > 0}
            onOpenCitation={openCitation}
            onSummarize={summarizeSelected}
            onCreateQuiz={() => setQuizDialog(Date.now())}
          />
        )}
      </main>

      {viewer && (
        <>
          <div aria-hidden className="fixed inset-0 z-30 bg-ink/20 xl:hidden" onClick={() => setViewer(null)} />
          <div
            role="dialog"
            aria-label={`Dokumen ${viewer.title}`}
            className={cn(
              "fixed inset-y-0 right-0 z-40 w-full max-w-[640px] border-l border-rule shadow-float",
              "xl:sticky xl:top-6 xl:z-auto xl:h-[calc(100dvh-7rem)] xl:max-w-none xl:overflow-hidden xl:rounded-md xl:border xl:shadow-none",
            )}
          >
            <PdfViewer key={`${viewer.documentId}-${viewer.nonce}`} target={viewer} onClose={() => setViewer(null)} />
          </div>
        </>
      )}

      {quizDialog > 0 && (
        <CreateQuizDialog
          key={quizDialog}
          open
          onClose={() => setQuizDialog(0)}
          courseId={course.id}
          documents={ready.map((d) => ({ id: d.id, title: d.title, pageCount: d.pageCount }))}
          initialSelected={[...selected]}
        />
      )}

      {uploads.dragging && <DragOverlay courseName={course.name} />}
    </div>
  );
}
