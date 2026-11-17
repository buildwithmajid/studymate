"use client";

import { X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Segmented } from "@/components/ui/segmented";

type Doc = { id: string; title: string; pageCount: number | null };
type Count = 5 | 10 | 20;
type QType = "mcq" | "short" | "mixed";
type Difficulty = "mudah" | "sedang" | "sulit";

/** Dialog buat kuis (elemen <dialog> bawaan: fokus terkunci, Escape menutup). */
export function CreateQuizDialog({
  open,
  onClose,
  courseId,
  documents,
  initialSelected,
}: {
  open: boolean;
  onClose: () => void;
  courseId: string;
  documents: Doc[];
  initialSelected: string[];
}) {
  const router = useRouter();
  const ref = useRef<HTMLDialogElement>(null);
  const [selected, setSelected] = useState<Set<string>>(() => new Set(initialSelected));
  const [count, setCount] = useState<Count>(10);
  const [type, setType] = useState<QType>("mcq");
  const [difficulty, setDifficulty] = useState<Difficulty>("sedang");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (open && !el.open) el.showModal();
    if (!open && el.open) el.close();
  }, [open]);

  // Next 16 menyembunyikan halaman lama dengan <Activity> alih-alih melepasnya. Dialog modal yang
  // tetap terbuka di halaman tersembunyi membuat halaman baru tidak bisa difokus, jadi tutup saat disembunyikan.
  useLayoutEffect(() => {
    const el = ref.current;
    return () => {
      if (el?.open) el.close();
    };
  }, []);

  async function submit() {
    setPending(true);
    setError(null);
    try {
      const res = await fetch("/api/quizzes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ courseId, documentIds: [...selected], count, type, difficulty }),
      });
      const data = (await res.json().catch(() => ({}))) as { quizId?: string; error?: string };
      if (!res.ok || !data.quizId) {
        setError(data.error ?? "Kuis gagal dibuat.");
        return;
      }
      ref.current?.close();
      onClose();
      router.push(`/app/c/${courseId}/quiz/${data.quizId}`);
    } catch {
      setError("Koneksi terputus. Coba lagi.");
    } finally {
      setPending(false);
    }
  }

  return (
    <dialog
      ref={ref}
      onClose={onClose}
      onCancel={(e) => {
        if (pending) e.preventDefault();
      }}
      aria-labelledby="quiz-dialog-title"
      className="m-auto w-[min(560px,calc(100vw-2rem))] rounded-md border border-rule bg-surface p-0 text-ink shadow-float backdrop:bg-ink/30"
    >
      <form
        method="dialog"
        onSubmit={(e) => {
          e.preventDefault();
          if (selected.size > 0 && !pending) void submit();
        }}
      >
        <header className="flex items-start justify-between gap-4 border-b border-rule px-5 py-4">
          <div>
            <h2 id="quiz-dialog-title" className="font-display text-h3 text-ink">
              Buat kuis
            </h2>
            <p className="mt-0.5 text-small text-ink-muted">Soal dibuat dari materi yang kamu pilih, lengkap dengan pembahasan.</p>
          </div>
          <Button size="icon" variant="ghost" aria-label="Tutup" onClick={onClose} disabled={pending}>
            <X />
          </Button>
        </header>

        <div className="flex flex-col gap-5 px-5 py-5">
          <fieldset>
            <legend className="text-small font-medium text-ink">Materi</legend>
            <ul className="mt-1.5 max-h-48 overflow-y-auto rounded-sm border border-rule">
              {documents.map((d) => (
                <li key={d.id} className="border-b border-rule last:border-b-0">
                  <label className="flex cursor-pointer items-center gap-2.5 px-3 py-2 hover:bg-ink/[0.03]">
                    <input
                      type="checkbox"
                      aria-label={`Pakai ${d.title}`}
                      className="size-4 accent-accent"
                      checked={selected.has(d.id)}
                      onChange={() =>
                        setSelected((s) => {
                          const next = new Set(s);
                          if (next.has(d.id)) next.delete(d.id);
                          else next.add(d.id);
                          return next;
                        })
                      }
                    />
                    <span className="min-w-0 flex-1 truncate text-ui">{d.title}</span>
                    {d.pageCount && <span className="font-mono text-meta text-ink-muted">{d.pageCount} hlm.</span>}
                  </label>
                </li>
              ))}
            </ul>
          </fieldset>

          <div className="flex flex-wrap gap-x-6 gap-y-4">
            <Segmented<Count>
              label="Jumlah soal"
              value={count}
              onChange={setCount}
              options={[5, 10, 20].map((n) => ({ value: n as Count, label: String(n) }))}
            />
            <Segmented<Difficulty>
              label="Kesulitan"
              value={difficulty}
              onChange={setDifficulty}
              options={[
                { value: "mudah", label: "Mudah" },
                { value: "sedang", label: "Sedang" },
                { value: "sulit", label: "Sulit" },
              ]}
            />
          </div>
          <Segmented<QType>
            label="Jenis soal"
            value={type}
            onChange={setType}
            options={[
              { value: "mcq", label: "Pilihan ganda" },
              { value: "short", label: "Isian singkat" },
              { value: "mixed", label: "Campuran" },
            ]}
          />

          {error && (
            <p role="alert" className="rounded-sm border-l-2 border-danger bg-danger-soft px-3 py-2 text-small text-ink">
              {error}
            </p>
          )}
        </div>

        <footer className="flex items-center justify-between gap-3 border-t border-rule px-5 py-3">
          <p className="font-mono text-meta text-ink-muted">{pending ? "Biasanya 20–60 detik" : `${selected.size} dokumen dipilih`}</p>
          <div className="flex gap-2">
            <Button variant="ghost" onClick={onClose} disabled={pending}>
              Batal
            </Button>
            <Button type="submit" variant="primary" disabled={selected.size === 0} pending={pending} pendingLabel={`Membuat ${count} soal…`}>
              Buat {count} soal
            </Button>
          </div>
        </footer>
      </form>
    </dialog>
  );
}
