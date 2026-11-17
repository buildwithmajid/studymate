"use client";

import { FileUp, RotateCcw, Trash2, X } from "lucide-react";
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

type Upload = { key: string; name: string; progress: number; error?: string };

const POLL_MS = 2000;

export function DocumentPanel({
  courseId,
  courseName,
  documents,
}: {
  courseId: string;
  courseName: string;
  documents: DocItem[];
}) {
  const router = useRouter();
  const toast = useToast();
  const [docs, removeOptimistic] = useOptimistic(documents, (state, id: string) => state.filter((d) => d.id !== id));
  const [uploads, setUploads] = useState<Upload[]>([]);
  const [dragging, setDragging] = useState(false);
  const [, startTransition] = useTransition();
  const inputRef = useRef<HTMLInputElement>(null);
  const dragDepth = useRef(0);

  const busy = docs.some((d) => d.status === "queued" || d.status === "processing");
  const uploading = uploads.some((u) => !u.error);

  // Perbarui status selama ada dokumen yang masih diproses.
  useEffect(() => {
    if (!busy) return;
    const t = setInterval(() => router.refresh(), POLL_MS);
    return () => clearInterval(t);
  }, [busy, router]);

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
            let message = "Unggahan gagal. Coba lagi.";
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
      // Satu per satu: progres jelas dan tidak membebani server dev.
      for (const { file, key } of accepted) await uploadOne(file, key);
    },
    [toast, uploadOne],
  );

  // Drag-and-drop ke seluruh jendela.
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

  const empty = docs.length === 0 && uploads.length === 0;
  const readyCount = docs.filter((d) => d.status === "ready").length;

  return (
    <div className="grid gap-10 md:grid-cols-[300px_minmax(0,1fr)] md:gap-12">
      <input
        ref={inputRef}
        type="file"
        accept="application/pdf,.pdf"
        multiple
        className="sr-only"
        tabIndex={-1}
        aria-hidden
        onChange={(e) => {
          if (e.target.files) void addFiles(e.target.files);
          e.target.value = "";
        }}
      />

      <aside aria-label="Materi">
        <div className="flex items-center justify-between">
          <h2 className="font-mono text-meta text-ink-muted">
            Materi{docs.length > 0 && ` · ${docs.length}`}
          </h2>
          <Button size="sm" variant="ghost" onClick={() => inputRef.current?.click()}>
            <FileUp /> Unggah
          </Button>
        </div>

        <ul className="mt-2 border-t border-rule">
          {uploads.map((u) => (
            <li key={u.key} className="flex flex-col gap-1.5 border-b border-rule py-2.5">
              <div className="flex items-center justify-between gap-3">
                <span className="truncate text-ui text-ink">{u.name}</span>
                {u.error ? (
                  <button
                    type="button"
                    aria-label={`Tutup pesan untuk ${u.name}`}
                    onClick={() => setUploads((list) => list.filter((x) => x.key !== u.key))}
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

          {docs.map((d) => (
            <li key={d.id} className="group flex flex-col gap-0.5 border-b border-rule py-2.5">
              <div className="flex items-center justify-between gap-3">
                <span className="min-w-0 flex-1 truncate text-ui text-ink" title={d.title}>
                  {d.title}
                </span>
                <StatusTag status={d.status} />
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-meta text-ink-muted">
                  {d.pageCount ? `${d.pageCount} hlm. · ` : ""}
                  {formatBytes(d.sizeBytes)}
                  {d.keywordOnly && (
                    <span title="Embedding belum aktif: pencarian memakai kata kunci saja."> · kata kunci</span>
                  )}
                </span>
                <span className="flex gap-0.5 sm:opacity-0 sm:transition-opacity sm:group-focus-within:opacity-100 sm:group-hover:opacity-100">
                  <Button size="icon" variant="ghost" className="size-6" aria-label={`Hapus ${d.title}`} title="Hapus" onClick={() => remove(d)}>
                    <Trash2 className="size-3.5!" />
                  </Button>
                </span>
              </div>
              {d.status === "failed" && d.error && (
                <div className="mt-1 flex items-start justify-between gap-2">
                  <span className="text-small text-danger">{d.error}</span>
                  <Button size="sm" variant="ghost" className="-mr-1 shrink-0" onClick={() => retry(d)}>
                    <RotateCcw /> Coba lagi
                  </Button>
                </div>
              )}
            </li>
          ))}
        </ul>

        {empty && <p className="mt-3 text-small text-ink-muted">Belum ada materi.</p>}
      </aside>

      <section aria-label="Tanya jawab" className="min-w-0">
        {empty ? (
          <button
            type="button"
            onClick={() => inputRef.current?.click()}
            className="flex w-full flex-col items-start gap-3 rounded-md border border-dashed border-rule bg-surface px-6 py-10 text-left transition-colors hover:border-ink-muted sm:px-10 sm:py-14"
          >
            <FileUp className="size-5 text-ink-muted" strokeWidth={1.5} />
            <span className="font-display text-h3 text-ink">Unggah slide atau modul {courseName}</span>
            <span className="max-w-[52ch] text-ui text-ink-muted">
              Tarik file PDF ke halaman ini, atau klik untuk memilih. Bisa beberapa file sekaligus.
            </span>
            <span className="font-mono text-meta text-ink-muted">PDF · maks. {formatBytes(MAX_UPLOAD_BYTES)} per file</span>
          </button>
        ) : (
          <div className="border-l-2 border-rule pl-4">
            <p className="font-mono text-meta text-ink-muted">
              {readyCount} dari {docs.length} dokumen siap
              {busy && " · memproses…"}
              {uploading && " · mengunggah…"}
            </p>
            <p className="mt-2 max-w-[56ch] text-body text-ink-muted">
              Tanya jawab dengan materi akan muncul di sini. Dokumen berstatus <span className="text-ink">Siap</span> sudah
              dipotong per halaman dan siap dicari.
            </p>
          </div>
        )}
      </section>

      {dragging && (
        <div
          aria-hidden
          className="pointer-events-none fixed inset-3 z-40 grid place-items-center rounded-md border-2 border-dashed border-accent bg-paper/90"
        >
          <p className="font-display text-h2 text-ink">Lepaskan untuk mengunggah ke {courseName}</p>
        </div>
      )}
    </div>
  );
}

export function DocumentPanelSkeleton() {
  return (
    <div className={cn("grid gap-10 md:grid-cols-[300px_minmax(0,1fr)] md:gap-12")} aria-busy>
      <div className="flex flex-col gap-3 border-t border-rule pt-3">
        {[0, 1, 2].map((i) => (
          <div key={i} className="h-10 rounded-sm bg-rule/60 motion-safe:animate-pulse" />
        ))}
      </div>
      <div className="h-40 rounded-md bg-rule/40 motion-safe:animate-pulse" />
    </div>
  );
}
