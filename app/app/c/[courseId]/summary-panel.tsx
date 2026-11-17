"use client";

import { ArrowLeft, FileText, RefreshCw } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import ReactMarkdown from "react-markdown";
import type { SummaryEvent } from "@/app/api/documents/[documentId]/summary/route";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/misc";
import { getSummary } from "./quiz-actions";

type State =
  | { phase: "loading" }
  | { phase: "empty" }
  | { phase: "streaming"; content: string }
  | { phase: "ready"; content: string; createdAt?: string }
  | { phase: "error"; message: string; content?: string };

export function SummaryPanel({
  document,
  enabled,
  onOpenPage,
  onBack,
}: {
  document: { id: string; title: string; pageCount: number | null };
  enabled: boolean;
  onOpenPage: (page: number) => void;
  onBack: () => void;
}) {
  const [state, setState] = useState<State>({ phase: "loading" });
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    let alive = true;
    getSummary(document.id).then((s) => {
      if (!alive) return;
      setState(s ? { phase: "ready", content: s.content, createdAt: s.createdAt } : { phase: "empty" });
    });
    return () => {
      alive = false;
      abortRef.current?.abort();
    };
  }, [document.id]);

  async function generate() {
    const controller = new AbortController();
    abortRef.current = controller;
    setState({ phase: "streaming", content: "" });
    let content = "";
    try {
      const res = await fetch(`/api/documents/${document.id}/summary`, { method: "POST", signal: controller.signal });
      if (!res.ok || !res.body) {
        const message = ((await res.json().catch(() => ({}))) as { error?: string }).error ?? "Ringkasan gagal dibuat.";
        return setState({ phase: "error", message });
      }
      const reader = res.body.pipeThrough(new TextDecoderStream()).getReader();
      let buffer = "";
      for (;;) {
        const { value, done } = await reader.read();
        if (done) break;
        buffer += value;
        const lines = buffer.split("\n");
        buffer = lines.pop() ?? "";
        for (const line of lines) {
          if (!line.trim()) continue;
          const e = JSON.parse(line) as SummaryEvent;
          if (e.t === "text") {
            content += e.text;
            setState({ phase: "streaming", content });
          } else if (e.t === "done") {
            setState({ phase: "ready", content, createdAt: new Date().toISOString() });
          } else {
            setState({ phase: "error", message: e.message, content });
          }
        }
      }
    } catch (err) {
      if ((err as Error).name !== "AbortError") setState({ phase: "error", message: "Koneksi terputus. Coba lagi.", content });
    }
  }

  const content = "content" in state ? state.content : "";

  return (
    <div className="max-w-[72ch]">
      <button type="button" onClick={onBack} className="inline-flex items-center gap-1.5 text-small text-ink-muted hover:text-ink">
        <ArrowLeft className="size-4" strokeWidth={1.5} /> Kembali ke tanya jawab
      </button>
      <div className="mt-5 flex items-start justify-between gap-4">
        <div className="min-w-0">
          <p className="font-mono text-meta text-ink-muted">
            Ringkasan{document.pageCount ? ` · ${document.pageCount} hlm.` : ""}
          </p>
          <h2 className="mt-1 truncate font-display text-h2 text-ink" title={document.title}>
            {document.title}
          </h2>
        </div>
        {state.phase === "ready" && enabled && (
          <Button size="sm" variant="ghost" onClick={generate} title="Buat ulang ringkasan">
            <RefreshCw /> Buat ulang
          </Button>
        )}
      </div>

      <div className="mt-6 border-l-2 border-rule pl-4">
        {state.phase === "loading" && (
          <div className="flex flex-col gap-2.5" aria-busy>
            <Skeleton className="h-4 w-[90%]" />
            <Skeleton className="h-4 w-[80%]" />
            <Skeleton className="h-4 w-[60%]" />
          </div>
        )}

        {state.phase === "empty" && (
          <div>
            <p className="text-body text-ink-muted">
              Belum ada ringkasan. Ringkasan dibuat sekali, lalu disimpan, lengkap dengan rujukan halaman.
            </p>
            {enabled ? (
              <Button className="mt-4" variant="primary" onClick={generate}>
                <FileText /> Buat ringkasan
              </Button>
            ) : (
              <p className="mt-3 text-small text-ink-muted">
                Ringkasan belum aktif. Isi <code className="font-mono text-meta text-ink">OPENROUTER_API_KEY</code> di{" "}
                <code className="font-mono text-meta text-ink">.env.local</code>.
              </p>
            )}
          </div>
        )}

        {state.phase === "streaming" && !content && (
          <p className="flex items-center gap-2 font-mono text-meta text-ink-muted">
            <span aria-hidden className="size-1.5 rounded-full bg-accent motion-safe:animate-pulse" />
            Membaca {document.pageCount ?? ""} halaman…
          </p>
        )}

        {content && (
          <div className="answer text-body text-ink" aria-busy={state.phase === "streaming" || undefined}>
            <ReactMarkdown
              components={{
                a: ({ href, children }) => {
                  const m = href?.match(/^#page-(\d+)$/);
                  if (m) {
                    return (
                      <button
                        type="button"
                        onClick={() => onOpenPage(Number(m[1]))}
                        className="mx-0.5 rounded-sm px-0.5 align-baseline font-mono text-meta text-accent hover:bg-accent-soft"
                      >
                        {children}
                      </button>
                    );
                  }
                  return <span>{children}</span>;
                },
                img: () => null,
                h1: ({ children }) => <p className="font-semibold">{children}</p>,
                h2: ({ children }) => <p className="font-semibold">{children}</p>,
                h3: ({ children }) => <p className="font-semibold">{children}</p>,
              }}
            >
              {content}
            </ReactMarkdown>
          </div>
        )}

        {state.phase === "error" && (
          <div className="mt-3">
            <p role="alert" className="text-small text-danger">
              {state.message}
            </p>
            <Button className="mt-2" size="sm" onClick={generate}>
              Coba lagi
            </Button>
          </div>
        )}
      </div>
    </div>
  );
}
