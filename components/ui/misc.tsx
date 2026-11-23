import type { ComponentProps, ReactNode } from "react";
import { cn } from "@/lib/cn";

export type DocumentStatus = "queued" | "processing" | "ready" | "failed";

const statusLabel: Record<DocumentStatus, string> = {
  queued: "Mengantre",
  processing: "Memproses",
  ready: "Siap",
  failed: "Gagal",
};

const statusDot: Record<DocumentStatus, string> = {
  queued: "border border-ink-muted",
  processing: "bg-accent motion-safe:animate-pulse",
  ready: "bg-accent",
  failed: "bg-danger",
};

export function StatusTag({ status }: { status: DocumentStatus }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 font-mono text-meta",
        status === "failed" ? "text-danger" : "text-ink-muted",
      )}
    >
      <span aria-hidden className={cn("size-1.5 rounded-full", statusDot[status])} />
      {statusLabel[status]}
    </span>
  );
}

export function Kbd({ children }: { children: ReactNode }) {
  return (
    <kbd className="inline-flex h-5 min-w-5 items-center justify-center rounded-sm border border-rule bg-surface px-1 font-mono text-meta text-ink-muted">
      {children}
    </kbd>
  );
}

export function Skeleton({ className, ...props }: ComponentProps<"div">) {
  return (
    <div aria-hidden className={cn("rounded-sm bg-rule/70 motion-safe:animate-pulse", className)} {...props} />
  );
}

/** Strip warna modern untuk label mata kuliah. */
export const courseColors = {
  hijau: "#10b981",
  biru: "#2563eb",
  bata: "#f97316",
  ungu: "#0ea5e9",
  kunyit: "#eab308",
  abu: "#64748b",
} as const;

export function CourseSwatch({ color }: { color: keyof typeof courseColors }) {
  return (
    <span
      aria-hidden
      className="inline-block h-4 w-[3px] shrink-0 rounded-full"
      style={{ background: courseColors[color] }}
    />
  );
}
