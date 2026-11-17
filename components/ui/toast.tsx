"use client";

import { X } from "lucide-react";
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { cn } from "@/lib/cn";

type ToastInput = {
  title: string;
  description?: string;
  tone?: "default" | "danger";
  /** Contoh: { label: "Urungkan", onClick: restore } untuk aksi yang bisa dibatalkan. */
  action?: { label: string; onClick: () => void };
  durationMs?: number;
};

type ToastItem = ToastInput & { id: number };

const ToastContext = createContext<((t: ToastInput) => void) | null>(null);

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error("useToast harus dipakai di dalam <Toaster>");
  return ctx;
}

export function Toaster({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([]);
  const nextId = useRef(1);

  const dismiss = useCallback((id: number) => {
    setItems((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const push = useCallback((t: ToastInput) => {
    const id = nextId.current++;
    // Maksimal 3 toast sekaligus; yang paling lama dibuang.
    setItems((prev) => [...prev.slice(-2), { ...t, id }]);
  }, []);

  return (
    <ToastContext.Provider value={push}>
      {children}
      <ol
        aria-live="polite"
        aria-label="Notifikasi"
        className="pointer-events-none fixed inset-x-4 bottom-4 z-50 flex flex-col gap-2 sm:inset-x-auto sm:left-6 sm:w-[360px]"
      >
        {items.map((t) => (
          <ToastRow key={t.id} item={t} onDismiss={() => dismiss(t.id)} />
        ))}
      </ol>
    </ToastContext.Provider>
  );
}

function ToastRow({ item, onDismiss }: { item: ToastItem; onDismiss: () => void }) {
  const [paused, setPaused] = useState(false);
  const duration = item.durationMs ?? 5000;

  useEffect(() => {
    if (paused) return;
    const timer = setTimeout(onDismiss, duration);
    return () => clearTimeout(timer);
  }, [paused, duration, onDismiss]);

  return (
    <li
      role="status"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
      className={cn(
        "pointer-events-auto flex items-start gap-3 rounded-md border border-rule bg-surface py-3 pl-4 pr-2 shadow-float",
        "motion-safe:animate-[toast-in_160ms_var(--ease-out)]",
        item.tone === "danger" && "border-l-2 border-l-danger",
      )}
    >
      <div className="min-w-0 flex-1">
        <p className="text-ui font-medium text-ink">{item.title}</p>
        {item.description && <p className="mt-0.5 text-small text-ink-muted">{item.description}</p>}
      </div>
      {item.action && (
        <button
          type="button"
          onClick={() => {
            item.action?.onClick();
            onDismiss();
          }}
          className="h-7 shrink-0 rounded-sm px-2 text-small font-medium text-accent hover:bg-accent-soft"
        >
          {item.action.label}
        </button>
      )}
      <button
        type="button"
        onClick={onDismiss}
        aria-label="Tutup notifikasi"
        className="grid size-7 shrink-0 place-items-center rounded-sm text-ink-muted hover:bg-ink/5 hover:text-ink"
      >
        <X className="size-4" strokeWidth={1.5} />
      </button>
    </li>
  );
}
