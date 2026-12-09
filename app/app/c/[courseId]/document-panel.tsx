"use client";

import { FileText, FileUp, RotateCcw, Trash2, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useOptimistic, useRef, useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { StatusTag, type DocumentStatus } from "@/components/ui/misc";
import { useToast } from "@/components/ui/toast";
import { cn } from "@/lib/cn";
import { MAX_UPLOAD_BYTES, checkUploadFile, formatBytes } from "@/lib/upload-rules";
import { deleteDocument, restoreDocument, retryDocument } from "./actions";

export type DocItem = {
  id: string;
  title: string;
  status: DocumentStatus;
  error: string | null;
  pageCount: number | null;
  sizeBytes: number;
  keywordOnly: boolean;
};

export type Upload = { key: string; name: string; progress: number; error?: string };

const POLL_MS = 2000;

/** Unggah via XHR (progres per file) + drag-and-drop ke seluruh jendela. */
export function useUploads(courseId: string) {
  const router = useRouter();
  const toast = useToast();
  const [uploads, setUploads] = useState<Upload[]>([]);
  const [dragging, setDragging] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const dragDepth = useRef(0);

  const patch = (key: string, p: Partial<Upload>) =>
    setUploads((list) => list.map((u) => (u.key === key ? { ...u, ...p } : u)));

  const uploadOne = useCallback(
    (file: File, key: string) =>
      new Promise<void>((resolve) => {
        const xhr = new XMLHttpRequest();
        xhr.open("POST", `/api/courses/${courseId}/documents`);
        xhr.upload.onprogress = (e) => {
          if (e.lengthComputable) patch(key, { progress: e.loaded / e.total });
        };
        xhr.onload = () => {
          if (xhr.status === 201) {
            setUploads((list) => list.filter((u) => u.key !== key));
            router.refresh();
          } else {
            let message =
              xhr.status === 413
                ? "Ukuran file melebihi batas upload server (4,5 MB). Kompres file atau pecah jadi beberapa bagian."
                : "Unggahan gagal. Coba lagi.";
            try {
              message = (JSON.parse(xhr.responseText) as { error?: string }).error ?? message;
            } catch {}
            patch(key, { error: message });
          }
          resolve();
        };
        xhr.onerror = () => {
          patch(key, { error: "Koneksi terputus saat mengunggah." });
          resolve();
        };
        const form = new FormData();
        form.append("file", file);
        xhr.send(form);
      }),
    [courseId, router],
  );

  const addFiles = useCallback(
    async (files: FileList | File[]) => {
      const accepted: { file: File; key: string }[] = [];
      for (const file of Array.from(files)) {
        const problem = checkUploadFile(file);
        if (problem) {
          toast({ tone: "danger", title: "File tidak diunggah", description: problem });
          continue;
        }
        accepted.push({ file, key: `${file.name}-${file.size}-${crypto.randomUUID()}` });
      }
      if (accepted.length === 0) return;
      setUploads((list) => [...list, ...accepted.map(({ file, key }) => ({ key, name: file.name, progress: 0 }))]);
      for (const { file, key } of accepted) await uploadOne(file, key);
    },
    [toast, uploadOne],
  );

  useEffect(() => {
    const hasFiles = (e: DragEvent) => Array.from(e.dataTransfer?.types ?? []).includes("Files");
    const enter = (e: DragEvent) => {
      if (!hasFiles(e)) return;
      e.preventDefault();
      dragDepth.current++;
      setDragging(true);
    };
    const over = (e: DragEvent) => {
      if (hasFiles(e)) e.preventDefault();
    };
    const leave = (e: DragEvent) => {
      if (!hasFiles(e)) return;
      dragDepth.current = Math.max(0, dragDepth.current - 1);
      if (dragDepth.current === 0) setDragging(false);
    };
    const drop = (e: DragEvent) => {
      if (!hasFiles(e)) return;
      e.preventDefault();
      dragDepth.current = 0;
      setDragging(false);
      if (e.dataTransfer?.files.length) void addFiles(e.dataTransfer.files);
    };
    window.addEventListener("dragenter", enter);
    window.addEventListener("dragover", over);
    window.addEventListener("dragleave", leave);
    window.addEventListener("drop", drop);
    return () => {
      window.removeEventListener("dragenter", enter);
      window.removeEventListener("dragover", over);
      window.removeEventListener("dragleave", leave);
      window.removeEventListener("drop", drop);
    };
  }, [addFiles]);

  const input = (
    <input
      ref={inputRef}
      type="file"
      accept="application/pdf,.pdf,.pptx,.docx,application/vnd.openxmlformats-officedocument.presentationml.presentation,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
      multiple
      className="sr-only"
      tabIndex={-1}
      aria-hidden
      onChange={(e) => {
        if (e.target.files) void addFiles(e.target.files);
        e.target.value = "";
      }}
    />
  );

  const openPicker = useCallback(() => inputRef.current?.click(), []);

  return {
    uploads,
    dragging,
    input,
    openPicker,
    dismiss: (key: string) => setUploads((list) => list.filter((u) => u.key !== key)),
  };
}

/** Perbarui halaman berkala selama ada dokumen yang masih diproses. */
export function usePollWhileBusy(docs: DocItem[]) {
  const router = useRouter();
  const busy = docs.some((d) => d.status === "queued" || d.status === "processing");
  useEffect(() => {
    if (!busy) return;
    const t = setInterval(() => router.refresh(), POLL_MS);
    return () => clearInterval(t);
  }, [busy, router]);
  return busy;
}

export function DocumentList({
  documents,
  uploads,
  selected,
  onToggle,
  onOpen,
  onPick,
  onDismissUpload,
  onSummarize,
}: {
  documents: DocItem[];
  uploads: Upload[];
  selected: Set<string>;
  onToggle: (id: string) => void;
  onOpen: (doc: DocItem) => void;
  onPick: () => void;
  onDismissUpload: (key: string) => void;
  onSummarize: (doc: DocItem) => void;
}) {
  const toast = useToast();
  const [docs, removeOptimistic] = useOptimistic(documents, (state, id: string) => state.filter((d) => d.id !== id));
  const [, startTransition] = useTransition();

  function remove(doc: DocItem) {
    startTransition(async () => {
      removeOptimistic(doc.id);
      const res = await deleteDocument(doc.id);
      if (!res.ok) return void toast({ tone: "danger", title: res.error });
      toast({
        title: `${doc.title} dihapus`,
        action: {
          label: "Urungkan",
          onClick: () =>
            startTransition(async () => {
              const r = await restoreDocument(doc.id);
              if (!r.ok) toast({ tone: "danger", title: r.error });
            }),
        },
      });
    });
  }

  function retry(doc: DocItem) {
    startTransition(async () => {
      const res = await retryDocument(doc.id);
      if (!res.ok) toast({ tone: "danger", title: res.error });
    });
  }

  return (
    <section aria-label="Materi">
      <div className="flex items-center justify-between">
        <h2 className="font-mono text-meta text-ink-muted">Materi{docs.length > 0 && ` · ${docs.length}`}</h2>
        <Button size="sm" variant="secondary" onClick={onPick}>
          <FileUp /> Unggah
        </Button>
      </div>

      <ul className="mt-2.5 flex flex-col divide-y divide-rule border-t border-rule">
        {uploads.map((u) => (
          <li key={u.key} className="flex flex-col gap-1.5 border-b border-rule py-2.5">
            <div className="flex items-center justify-between gap-3">
              <span className="truncate text-ui text-ink">{u.name}</span>
              {u.error ? (
                <button
                  type="button"
                  aria-label={`Tutup pesan untuk ${u.name}`}
                  onClick={() => onDismissUpload(u.key)}
                  className="grid size-6 place-items-center rounded-sm text-ink-muted hover:bg-ink/5 hover:text-ink"
                >
                  <X className="size-3.5" strokeWidth={1.5} />
                </button>
              ) : (
                <span className="font-mono text-meta text-ink-muted">{Math.round(u.progress * 100)}%</span>
              )}
            </div>
            {u.error ? (
              <span className="text-small text-danger">{u.error}</span>
            ) : (
              <div className="h-0.5 w-full overflow-hidden rounded-full bg-rule" aria-hidden>
                <div className="h-full bg-accent transition-[width] duration-150" style={{ width: `${u.progress * 100}%` }} />
              </div>
            )}
          </li>
        ))}

        {docs.map((d) => {
          const ready = d.status === "ready";
          return (
            <li key={d.id} className="group flex flex-col gap-1 py-2.5">
              <div className="flex items-center gap-2">
                <input
                  type="checkbox"
                  className="size-3.5 shrink-0 cursor-pointer accent-accent disabled:cursor-not-allowed disabled:opacity-40"
                  checked={ready && selected.has(d.id)}
                  disabled={!ready}
                  onChange={() => onToggle(d.id)}
                  aria-label={`Pakai ${d.title} di chat`}
                  title="Pakai di chat"
                />
                <button
                  type="button"
                  onClick={() => ready && onOpen(d)}
                  disabled={!ready}
                  className="min-w-0 flex-1 truncate text-left text-ui text-ink enabled:hover:text-accent enabled:hover:underline enabled:hover:decoration-accent/40 enabled:hover:underline-offset-2"
                  title={ready ? `Buka ${d.title}` : d.title}
                >
                  {d.title}
                </button>
                {!ready && <StatusTag status={d.status} />}
              </div>
              <div className="flex items-center justify-between gap-2 pl-5.5">
                <span className="font-mono text-meta text-ink-muted">
                  {d.pageCount ? `${d.pageCount} hlm. · ` : ""}
                  {formatBytes(d.sizeBytes)}
                  {d.keywordOnly && (
                    <span title="Embedding belum aktif: pencarian memakai kata kunci saja."> · kata kunci</span>
                  )}
                </span>
                <span className="flex gap-0.5 transition-opacity sm:opacity-40 sm:group-focus-within:opacity-100 sm:group-hover:opacity-100">
                  {ready && (
                    <Button
                      size="icon"
                      variant="ghost"
                      className="size-6"
                      aria-label={`Ringkasan ${d.title}`}
                      title="Ringkasan"
                      onClick={() => onSummarize(d)}
                    >
                      <FileText className="size-3.5!" />
                    </Button>
                  )}
                  <Button size="icon" variant="ghost" className="size-6" aria-label={`Hapus ${d.title}`} title="Hapus" onClick={() => remove(d)}>
                    <Trash2 className="size-3.5!" />
                  </Button>
                </span>
              </div>
              {d.status === "failed" && d.error && (
                <div className="mt-1 flex items-start justify-between gap-2 pl-5.5">
                  <span className="text-small text-danger">{d.error}</span>
                  <Button size="sm" variant="ghost" className="-mr-1 shrink-0" onClick={() => retry(d)}>
                    <RotateCcw /> Coba lagi
                  </Button>
                </div>
              )}
            </li>
          );
        })}
      </ul>
      {docs.length === 0 && uploads.length === 0 && <p className="mt-3 text-small text-ink-muted">Belum ada materi.</p>}
    </section>
  );
}

export function UploadDropzone({ courseName, onPick }: { courseName: string; onPick: () => void }) {
  return (
    <button
      type="button"
      onClick={onPick}
      className="group flex w-full flex-col items-start gap-4 rounded-md border border-dashed border-rule bg-surface px-6 py-10 text-left transition-colors hover:border-accent sm:px-10 sm:py-14"
    >
      <span className="grid size-10 place-items-center rounded-sm border border-rule bg-paper text-accent transition-colors group-hover:border-accent/40 group-hover:bg-accent-soft">
        <FileUp className="size-5" strokeWidth={1.5} />
      </span>
      <div>
        <span className="block font-display text-h2 text-ink">Unggah slide atau modul {courseName}</span>
        <span className="mt-2 block max-w-[52ch] text-body text-ink-muted">
          Tarik file PDF, PPTX, atau DOCX ke halaman ini, atau klik di sini untuk memilih dari komputer. Bisa unggah
          beberapa file sekaligus.
        </span>
      </div>
      <span className="inline-flex items-center gap-3">
        <span className="inline-flex h-9 items-center rounded-sm bg-accent px-3.5 text-ui font-medium text-on-accent group-hover:bg-accent-hover">
          Pilih file materi
        </span>
        <span className="font-mono text-meta text-ink-muted">
          PDF · PPTX · DOCX · maks. {formatBytes(MAX_UPLOAD_BYTES)} per file
        </span>
      </span>
    </button>
  );
}

export function DragOverlay({ courseName }: { courseName: string }) {
  return (
    <div
      aria-hidden
      className={cn(
        "pointer-events-none fixed inset-3 z-40 grid place-items-center rounded-md border-2 border-dashed border-accent bg-paper/90",
      )}
    >
      <p className="px-6 text-center font-display text-h2 text-ink">Lepaskan untuk mengunggah ke {courseName}</p>
    </div>
  );
}
