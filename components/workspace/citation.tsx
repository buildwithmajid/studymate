"use client";

import { cn } from "@/lib/cn";

export type CitationData = {
  n: number;
  documentId?: string;
  documentTitle: string;
  page: number;
  quote: string;
};

/** Penanda sitasi bernomor di dalam jawaban. Hover/fokus menampilkan kutipan. */
export function CitationMark({ citation, onOpen }: { citation: CitationData; onOpen?: (c: CitationData) => void }) {
  return (
    <span className="group relative inline-block align-super leading-none">
      <button
        type="button"
        onClick={() => onOpen?.(citation)}
        aria-label={`Sumber ${citation.n}: ${citation.documentTitle}, halaman ${citation.page}`}
        className={cn(
          "mx-px rounded-sm px-0.5 font-mono text-meta font-medium text-accent",
          "hover:bg-accent-soft focus-visible:bg-accent-soft",
        )}
      >
        {citation.n}
      </button>
      <span
        role="tooltip"
        className={cn(
          "pointer-events-none absolute bottom-full left-1/2 z-20 mb-2 w-72 -translate-x-1/2",
          "rounded-md border border-rule bg-surface p-3 text-left shadow-float",
          "invisible opacity-0 transition-opacity duration-150",
          "group-focus-within:visible group-focus-within:opacity-100 group-hover:visible group-hover:opacity-100",
        )}
      >
        <span className="block font-mono text-meta text-ink-muted">
          {citation.documentTitle} · hlm. {citation.page}
        </span>
        <span className="mt-1.5 block font-display text-ui italic leading-snug text-ink">
          <mark className="bg-highlight text-ink">&ldquo;{citation.quote}&rdquo;</mark>
        </span>
      </span>
    </span>
  );
}

export function SourceList({ citations, onOpen }: { citations: CitationData[]; onOpen?: (c: CitationData) => void }) {
  return (
    <ol className="mt-4 flex flex-col gap-1 border-t border-rule pt-3">
      {citations.map((c) => (
        <li key={c.n}>
          <button
            type="button"
            onClick={() => onOpen?.(c)}
            aria-label={`Sumber ${c.n}: ${c.documentTitle}, halaman ${c.page}`}
            className="group inline-flex items-baseline gap-2 rounded-sm text-left font-mono text-meta text-ink-muted hover:text-ink"
          >
            <span className="text-accent">{c.n}</span>
            <span className="underline decoration-rule underline-offset-2 group-hover:decoration-ink-muted">
              {c.documentTitle}
            </span>
            <span>· hlm. {c.page}</span>
          </button>
        </li>
      ))}
    </ol>
  );
}
