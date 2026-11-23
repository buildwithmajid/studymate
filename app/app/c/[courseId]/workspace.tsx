"use client";

import { ArrowLeft, Layers, Plus, Trash2 } from "lucide-react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useState, useTransition } from "react";
import { UPLOAD_EVENT } from "@/components/command-palette";
import type { CourseColor } from "@/app/app/course-list";
import { CourseSwatch } from "@/components/ui/misc";
import { useToast } from "@/components/ui/toast";
import type { ViewerTarget } from "@/components/workspace/pdf-viewer";
import type { StoredCitation } from "@/lib/db/schema";
import { cn } from "@/lib/cn";
import { deleteChat, deleteQuiz } from "./actions";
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
  flashcardStats,
  activeChatId,
  messages,
  llmEnabled,
}: {
  course: { id: string; name: string; code: string | null; color: CourseColor };
  documents: DocItem[];
  chats: ChatSummary[];
  quizzes: QuizSummary[];
  flashcardStats: { total: number; due: number };
  activeChatId: string | null;
  messages: ChatMessage[];
  llmEnabled: boolean;
}) {
  const router = useRouter();
  const toast = useToast();
  const [, startTransition] = useTransition();
  const uploads = useUploads(course.id);
  const { openPicker } = uploads;
  // "Unggah materi" dari command palette.
  useEffect(() => {
    window.addEventListener(UPLOAD_EVENT, openPicker);
    return () => window.removeEventListener(UPLOAD_EVENT, openPicker);
  }, [openPicker]);
  usePollWhileBusy(documents);
  const [deselected, setDeselected] = useState<Set<string>>(new Set());
  const [viewer, setViewer] = useState<ViewerTarget | null>(null);
  const [summaryDocId, setSummaryDocIdState] = useState<string | null>(null);
  // Layar sempit: satu panel pada satu waktu, dipilih lewat tab bawah.
  const [mobileTab, setMobileTab] = useState<"materi" | "tanya">("tanya");
  const setSummaryDocId = (id: string | null) => {
    setSummaryDocIdState(id);
    if (id) setMobileTab("tanya");
  };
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
    (c: StoredCitation) => {
      if (!c.documentTitle.toLowerCase().endsWith(".pdf")) {
        toast({ title: `${c.documentTitle} · hlm. ${c.page}`, description: c.quote });
        return;
      }
      setViewer({ documentId: c.documentId, title: c.documentTitle, page: c.page, quote: c.quote, nonce: Date.now() });
    },
    [toast],
  );
  const openDocument = (d: DocItem) => {
    if (!d.title.toLowerCase().endsWith(".pdf")) {
      setSummaryDocId(d.id);
      return;
    }
    setViewer({ documentId: d.id, title: d.title, page: 1, nonce: Date.now() });
  };

  function handleDeleteChat(id: string, title: string) {
    startTransition(async () => {
      const res = await deleteChat(id);
      if (!res.ok) return void toast({ tone: "danger", title: res.error });
      toast({ title: `Percakapan "${title}" dihapus` });
      if (id === activeChatId) router.replace(`/app/c/${course.id}`, { scroll: false });
    });
  }

  function handleDeleteQuiz(id: string, title: string) {
    startTransition(async () => {
      const res = await deleteQuiz(id);
      if (!res.ok) return void toast({ tone: "danger", title: res.error });
      toast({ title: `Kuis "${title}" dihapus` });
    });
  }

  const empty = documents.length === 0 && uploads.uploads.length === 0;
  const summaryDoc = ready.find((d) => d.id === summaryDocId) ?? null;
  const summarizeSelected = () => {
    const first = ready.find((d) => selected.has(d.id)) ?? ready[0];
    if (first) setSummaryDocId(first.id);
  };

  return (
    <div
      className={cn(
        "grid gap-6 lg:grid-cols-[280px_minmax(0,1fr)] lg:gap-8",
        !empty && "pb-16 lg:pb-0",
        viewer && "xl:grid-cols-[280px_minmax(0,1fr)_minmax(0,1fr)]",
      )}
    >
      {uploads.input}

      <aside className="flex flex-col gap-5 rounded-md border border-rule bg-surface p-4 shadow-[0_2px_10px_-4px_rgb(15_23_42/0.06)] lg:sticky lg:top-20 lg:max-h-[calc(100dvh-6.5rem)] lg:self-start lg:overflow-y-auto lg:overflow-x-hidden">
        <div>
          <Link href="/app" className="inline-flex items-center gap-1.5 text-small text-ink-muted transition-colors hover:text-ink">
            <ArrowLeft className="size-3.5" strokeWidth={1.5} /> Semua mata kuliah
          </Link>
          <div className="mt-4 flex items-center gap-2">
            <CourseSwatch color={course.color} />
            {course.code && (
              <span className="rounded-sm border border-rule bg-paper px-1.5 py-0.5 font-mono text-meta text-ink-muted">
                {course.code}
              </span>
            )}
          </div>
          <h1 className="mt-1.5 font-display text-h2 font-semibold leading-tight tracking-tight text-ink">{course.name}</h1>
        </div>

        <div className={cn("flex flex-col gap-5 border-t border-rule pt-5", !empty && mobileTab === "tanya" && "hidden lg:flex")}>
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
            <nav aria-label="Percakapan" className="border-t border-rule pt-5">
              <div className="flex items-center justify-between">
                <h2 className="font-mono text-meta text-ink-muted">Percakapan</h2>
                <Link
                  href={`/app/c/${course.id}`}
                  className="inline-flex h-7 items-center gap-1 rounded-sm px-2 text-small font-medium text-ink-muted hover:bg-ink/[0.05] hover:text-ink"
                >
                  <Plus className="size-3.5" strokeWidth={1.5} /> Baru
                </Link>
              </div>
              <ul className="mt-2 flex flex-col gap-0.5">
                {chats.map((c) => (
                  <li key={c.id} className="group flex items-center gap-1">
                    <Link
                      href={`/app/c/${course.id}?chat=${c.id}`}
                      scroll={false}
                      onClick={() => setMobileTab("tanya")}
                      aria-current={c.id === activeChatId ? "page" : undefined}
                      className="flex min-w-0 flex-1 flex-col rounded-sm px-2 py-1.5 transition-colors hover:bg-paper aria-[current=page]:bg-accent-soft aria-[current=page]:text-ink"
                    >
                      <span className="truncate text-ui text-ink">{c.title}</span>
                      <span className="font-mono text-meta text-ink-muted">{c.updatedLabel}</span>
                    </Link>
                    <button
                      type="button"
                      aria-label={`Hapus percakapan ${c.title}`}
                      title="Hapus percakapan"
                      onClick={() => handleDeleteChat(c.id, c.title)}
                      className="grid size-6 shrink-0 place-items-center rounded-sm text-ink-muted opacity-100 transition-opacity hover:bg-danger-soft hover:text-danger sm:opacity-0 sm:group-focus-within:opacity-100 sm:group-hover:opacity-100"
                    >
                      <Trash2 className="size-3.5" strokeWidth={1.5} />
                    </button>
                  </li>
                ))}
              </ul>
              {chats.length === 0 && <p className="mt-2 text-small text-ink-muted">Belum ada percakapan.</p>}
            </nav>
          )}

          {ready.length > 0 && (
            <section aria-label="Kuis" className="border-t border-rule pt-5">
              <div className="flex items-center justify-between">
                <h2 className="font-mono text-meta text-ink-muted">Kuis</h2>
                <button
                  type="button"
                  onClick={() => setQuizDialog(Date.now())}
                  className="inline-flex h-7 items-center gap-1 rounded-sm px-2 text-small font-medium text-ink-muted hover:bg-ink/[0.05] hover:text-ink"
                >
                  <Plus className="size-3.5" strokeWidth={1.5} /> Buat
                </button>
              </div>
              <ul className="mt-2 flex flex-col gap-0.5">
                {quizzes.map((q) => (
                  <li key={q.id} className="group flex items-center gap-1">
                    <Link
                      href={`/app/c/${course.id}/quiz/${q.id}`}
                      className="flex min-w-0 flex-1 flex-col rounded-sm px-2 py-1.5 transition-colors hover:bg-paper"
                    >
                      <span className="truncate text-ui text-ink">{q.title}</span>
                      <span className="font-mono text-meta text-ink-muted">{q.bestLabel}</span>
                    </Link>
                    <button
                      type="button"
                      aria-label={`Hapus kuis ${q.title}`}
                      title="Hapus kuis"
                      onClick={() => handleDeleteQuiz(q.id, q.title)}
                      className="grid size-6 shrink-0 place-items-center rounded-sm text-ink-muted opacity-100 transition-opacity hover:bg-danger-soft hover:text-danger sm:opacity-0 sm:group-focus-within:opacity-100 sm:group-hover:opacity-100"
                    >
                      <Trash2 className="size-3.5" strokeWidth={1.5} />
                    </button>
                  </li>
                ))}
              </ul>
              {quizzes.length === 0 && <p className="mt-2 text-small text-ink-muted">Belum ada kuis.</p>}
            </section>
          )}

          <section aria-label="Flashcard" className="border-t border-rule pt-5">
            <Link
              href={`/app/c/${course.id}/flashcards`}
              className="flex items-center justify-between gap-2 rounded-sm border border-rule bg-paper/70 px-3 py-2.5 transition-colors hover:border-accent/50 hover:bg-accent-soft/40"
            >
              <span className="flex items-center gap-2 text-ui font-medium text-ink">
                <Layers className="size-4 text-accent" strokeWidth={1.5} aria-hidden />
                Flashcard
              </span>
              <span className="font-mono text-meta text-ink-muted">
                {flashcardStats.due > 0
                  ? `${flashcardStats.due} ulang`
                  : flashcardStats.total > 0
                    ? `${flashcardStats.total} kartu`
                    : "Buka"}
              </span>
            </Link>
          </section>
        </div>
      </aside>

      <main className={cn("min-w-0", !empty && mobileTab === "materi" && "hidden lg:block")}>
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
            selectedCount={selected.size}
            totalReadyCount={ready.length}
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
              "xl:sticky xl:top-20 xl:z-auto xl:h-[calc(100dvh-6.5rem)] xl:max-w-none xl:overflow-hidden xl:rounded-md xl:border xl:shadow-none",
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

      {!empty && (
        <nav
          aria-label="Panel"
          className="fixed inset-x-0 bottom-0 z-20 grid h-14 grid-cols-2 border-t border-rule bg-surface lg:hidden"
        >
          {(
            [
              ["materi", `Materi · ${documents.length}`],
              ["tanya", summaryDoc ? "Ringkasan" : "Tanya"],
            ] as const
          ).map(([tab, label]) => (
            <button
              key={tab}
              type="button"
              aria-pressed={mobileTab === tab}
              onClick={() => setMobileTab(tab)}
              className="relative text-ui font-medium text-ink-muted aria-pressed:text-ink"
            >
              {label}
              {mobileTab === tab && <span aria-hidden className="absolute inset-x-8 top-0 h-0.5 bg-accent" />}
            </button>
          ))}
        </nav>
      )}

      {uploads.dragging && <DragOverlay courseName={course.name} />}
    </div>
  );
}
