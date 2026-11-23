"use client";

import { ArrowLeft, Check, Copy, Download, FileText, RefreshCw } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import ReactMarkdown from "react-markdown";
import type { SummaryEvent } from "@/app/api/documents/[documentId]/summary/route";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/misc";
import { cn } from "@/lib/cn";
import { getSummary } from "./quiz-actions";

type State =
  | { phase: "loading" }
  | { phase: "empty" }
  | { phase: "streaming"; content: string }
  | { phase: "ready"; content: string; createdAt?: string; range?: [number, number] }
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
  const maxPage = Math.max(1, document.pageCount ?? 1);
  const [scope, setScope] = useState<"all" | "range">("all");
  const [pageFrom, setPageFrom] = useState("1");
  const [pageTo, setPageTo] = useState(String(Math.min(10, maxPage)));
  const [cachedFull, setCachedFull] = useState<{ content: string; createdAt: string } | null>(null);
  const [state, setState] = useState<State>({ phase: "loading" });
  const [copied, setCopied] = useState(false);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    let alive = true;
    getSummary(document.id).then((s) => {
      if (!alive) return;
      setCachedFull(s);
      setState(s ? { phase: "ready", content: s.content, createdAt: s.createdAt } : { phase: "empty" });
    });
    return () => {
      alive = false;
      abortRef.current?.abort();
    };
  }, [document.id]);

  const parsedFrom = Math.max(1, Math.min(maxPage, Number(pageFrom) || 1));
  const parsedTo = Math.max(parsedFrom, Math.min(maxPage, Number(pageTo) || maxPage));

  function switchScope(next: "all" | "range") {
    abortRef.current?.abort();
    setScope(next);
    if (next === "all") {
      setState(cachedFull ? { phase: "ready", content: cachedFull.content, createdAt: cachedFull.createdAt } : { phase: "empty" });
    } else {
      setState({ phase: "empty" });
    }
  }

  async function generate() {
    const controller = new AbortController();
    abortRef.current = controller;
    setState({ phase: "streaming", content: "" });
    const useRange = scope === "range" && maxPage > 1;
    const rangeTuple: [number, number] | undefined = useRange ? [parsedFrom, parsedTo] : undefined;
    let content = "";
    try {
      const res = await fetch(`/api/documents/${document.id}/summary`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(useRange ? { pageFrom: parsedFrom, pageTo: parsedTo } : {}),
        signal: controller.signal,
      });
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
            const nowIso = new Date().toISOString();
            if (!useRange) setCachedFull({ content, createdAt: nowIso });
            setState({ phase: "ready", content, createdAt: nowIso, range: rangeTuple });
          } else {
            setState({ phase: "error", message: e.message, content });
          }
        }
      }
    } catch (err) {
      if ((err as Error).name !== "AbortError") setState({ phase: "error", message: "Koneksi terputus. Coba lagi.", content });
    }
  }

  const content = ("content" in state ? state.content : "") ?? "";
  const activeRange = state.phase === "ready" ? state.range : undefined;
  const exportableMarkdown = (raw: string) => {
    const rangeHeading = activeRange ? ` (Halaman ${activeRange[0]}–${activeRange[1]})` : "";
    return `# Ringkasan: ${document.title}${rangeHeading}\n\n` + raw.replace(/\[([^\]]+)\]\(#page-(\d+)\)/g, "($1)");
  };

  function downloadMarkdown() {
    if (!content) return;
    const blob = new Blob([exportableMarkdown(content)], { type: "text/markdown;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = window.document.createElement("a");
    const suffix = activeRange ? `-hlm-${activeRange[0]}-${activeRange[1]}` : "";
    a.href = url;
    a.download = `ringkasan-${document.title.replace(/\.[^.]+$/, "").replace(/[^\w.-]+/g, "_")}${suffix}.md`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="max-w-[72ch]">
      <button type="button" onClick={onBack} className="inline-flex items-center gap-1.5 text-small text-ink-muted hover:text-ink">
        <ArrowLeft className="size-4" strokeWidth={1.5} /> Kembali ke tanya jawab
      </button>
      <div className="mt-5 flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <p className="font-mono text-meta text-ink-muted">
            Ringkasan{document.pageCount ? ` · ${document.pageCount} hlm.` : ""}
            {activeRange ? ` · hlm. ${activeRange[0]}–${activeRange[1]}` : ""}
          </p>
          <h2 className="mt-1 truncate font-display text-h2 font-semibold tracking-tight text-ink" title={document.title}>
            {document.title}
          </h2>
        </div>
        {state.phase === "ready" && (
          <div className="flex items-center gap-1">
            <Button
              size="sm"
              variant="ghost"
              onClick={async () => {
                await navigator.clipboard.writeText(exportableMarkdown(content));
                setCopied(true);
                setTimeout(() => setCopied(false), 1500);
              }}
            >
              {copied ? <Check /> : <Copy />} {copied ? "Tersalin" : "Salin"}
            </Button>
            <Button size="sm" variant="ghost" onClick={downloadMarkdown} title="Unduh sebagai Markdown (.md)">
              <Download /> Unduh .md
            </Button>
            {enabled && (
              <Button size="sm" variant="ghost" onClick={generate} title="Buat ulang ringkasan">
                <RefreshCw /> Buat ulang
              </Button>
            )}
          </div>
        )}
      </div>

      {/* Pilihan cakupan: seluruh dokumen atau rentang halaman (hemat token untuk buku tebal) */}
      {maxPage > 1 && (
        <div className="mt-5 flex flex-wrap items-center gap-3 rounded-md border border-rule bg-surface p-3">
          <div role="group" aria-label="Cakupan ringkasan" className="inline-flex rounded-sm border border-rule bg-paper p-0.5">
            {(
              [
                ["all", "Seluruh dokumen"],
                ["range", "Rentang halaman"],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                aria-pressed={scope === id}
                onClick={() => switchScope(id)}
                className={cn(
                  "h-7 rounded-sm px-2.5 text-small font-medium transition-colors",
                  scope === id ? "bg-accent text-on-accent" : "text-ink-muted hover:text-ink",
                )}
              >
                {label}
              </button>
            ))}
          </div>

          {scope === "range" && (
            <div className="flex flex-wrap items-center gap-2">
              <label htmlFor="sum-from" className="font-mono text-meta text-ink-muted">
                Hlm.
              </label>
              <Input
                id="sum-from"
                type="number"
                min={1}
                max={maxPage}
                value={pageFrom}
                onChange={(e) => setPageFrom(e.target.value)}
                className="h-8 w-16 px-2 text-center font-mono"
              />
              <span className="font-mono text-meta text-ink-muted">–</span>
              <Input
                id="sum-to"
                aria-label="Sampai halaman"
                type="number"
                min={1}
                max={maxPage}
                value={pageTo}
                onChange={(e) => setPageTo(e.target.value)}
                className="h-8 w-16 px-2 text-center font-mono"
              />
              <span className="font-mono text-meta text-ink-muted">/ {maxPage}</span>
              {enabled && (
                <Button size="sm" variant="primary" onClick={generate} disabled={state.phase === "streaming"}>
                  Ringkas hlm. {parsedFrom}–{parsedTo}
                </Button>
              )}
            </div>
          )}
        </div>
      )}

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
              {scope === "range"
                ? `Pilih halaman awal dan akhir di atas untuk meringkas sebagian dari ${document.title} (lebih cepat dan hemat token).`
                : "Belum ada ringkasan. Ringkasan dibuat sekali, lalu disimpan, lengkap dengan rujukan halaman."}
            </p>
            {enabled ? (
              <Button className="mt-4" variant="primary" onClick={generate}>
                <FileText />{" "}
                {scope === "range" ? `Buat ringkasan hlm. ${parsedFrom}–${parsedTo}` : "Buat ringkasan"}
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
            {scope === "range"
              ? `Membaca halaman ${parsedFrom}–${parsedTo}…`
              : `Membaca ${document.pageCount ?? ""} halaman…`}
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
