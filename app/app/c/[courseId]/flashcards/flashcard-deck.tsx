"use client";

import { ArrowLeft, CheckCircle2, Download, Layers, Plus, RotateCw, Trash2 } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { Field, Input, Textarea } from "@/components/ui/input";
import { Kbd } from "@/components/ui/misc";
import { useToast } from "@/components/ui/toast";
import { cn } from "@/lib/cn";
import type { StoredCitation } from "@/lib/db/schema";
import { formatInterval, nextReview, type ReviewRating } from "@/lib/flashcards/srs";
import { createFlashcard, deleteFlashcard, importFlashcardsFromQuizzes, reviewFlashcard } from "./actions";

export type FlashcardItem = {
  id: string;
  front: string;
  back: string;
  citation: StoredCitation | null;
  repetitions: number;
  intervalDays: number;
  easeFactor: number;
  due: boolean;
  nextReviewIso: string;
};

const RATINGS: { id: ReviewRating; key: string; label: string; tone: string }[] = [
  { id: "again", key: "1", label: "Ulangi", tone: "border-danger/40 text-danger hover:bg-danger-soft" },
  { id: "hard", key: "2", label: "Ragu", tone: "border-rule text-ink hover:border-ink-muted" },
  { id: "good", key: "3", label: "Hafal", tone: "border-accent/40 text-accent hover:bg-accent-soft" },
  { id: "easy", key: "4", label: "Mudah", tone: "border-accent bg-accent text-on-accent hover:bg-accent-hover" },
];

export function FlashcardDeck({
  courseId,
  courseName,
  hasQuizzes,
  cards,
}: {
  courseId: string;
  courseName: string;
  hasQuizzes: boolean;
  cards: FlashcardItem[];
}) {
  const toast = useToast();
  const [mode, setMode] = useState<"study" | "manage">("study");
  const [flipped, setFlipped] = useState(false);
  const [adding, setAdding] = useState(false);
  const [front, setFront] = useState("");
  const [back, setBack] = useState("");
  const [reviewedIds, setReviewedIds] = useState<Set<string>>(new Set());
  const [pending, startTransition] = useTransition();

  const dueCards = cards.filter((c) => c.due && !reviewedIds.has(c.id));
  const current = dueCards[0] ?? null;

  const rate = useCallback(
    (card: FlashcardItem, rating: ReviewRating) => {
      setFlipped(false);
      if (rating !== "again") {
        setReviewedIds((prev) => new Set(prev).add(card.id));
      }
      startTransition(async () => {
        const res = await reviewFlashcard(card.id, rating);
        if (!res.ok) toast({ tone: "danger", title: res.error });
      });
    },
    [toast],
  );

  // Shortcut keyboard di mode belajar: Space buka jawaban, 1–4 pilih rating.
  useEffect(() => {
    if (mode !== "study" || !current || adding) return;
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement).tagName;
      if (tag === "INPUT" || tag === "TEXTAREA") return;
      if (e.code === "Space" && !flipped) {
        e.preventDefault();
        setFlipped(true);
      } else if (flipped && /^[1-4]$/.test(e.key)) {
        e.preventDefault();
        const r = RATINGS[Number(e.key) - 1]!;
        rate(current, r.id);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [mode, current, flipped, adding, rate]);

  function handleAdd(e: React.FormEvent) {
    e.preventDefault();
    startTransition(async () => {
      const res = await createFlashcard({ courseId, front, back });
      if (!res.ok) return void toast({ tone: "danger", title: res.error });
      setFront("");
      setBack("");
      setAdding(false);
      toast({ title: "Kartu ditambahkan." });
    });
  }

  function handleImport() {
    startTransition(async () => {
      const res = await importFlashcardsFromQuizzes(courseId);
      if (!res.ok) return void toast({ tone: "danger", title: res.error });
      toast({ title: `${res.added} kartu diimpor dari kuis.` });
    });
  }

  function handleDelete(id: string) {
    startTransition(async () => {
      const res = await deleteFlashcard(id);
      if (!res.ok) return void toast({ tone: "danger", title: res.error });
      toast({ title: "Kartu dihapus." });
    });
  }

  return (
    <div className="enter-up mx-auto max-w-[760px]">
      <Link href={`/app/c/${courseId}`} className="inline-flex items-center gap-1.5 text-small text-ink-muted hover:text-ink">
        <ArrowLeft className="size-4" strokeWidth={1.5} /> {courseName}
      </Link>

      <div className="mt-5 flex flex-wrap items-end justify-between gap-4 border-b border-rule pb-5">
        <div>
          <p className="font-mono text-meta font-medium text-accent">Spaced Repetition</p>
          <h1 className="mt-1 font-display text-h2 font-semibold tracking-tight text-ink">Flashcard</h1>
          <p className="mt-1 font-mono text-meta text-ink-muted">
            {dueCards.length} perlu diulang · {cards.length} total kartu
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div role="group" aria-label="Mode flashcard" className="inline-flex rounded-sm border border-rule bg-surface p-0.5">
            {(
              [
                ["study", `Belajar (${dueCards.length})`],
                ["manage", `Semua (${cards.length})`],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                aria-pressed={mode === id}
                onClick={() => setMode(id)}
                className={cn(
                  "h-7 rounded-sm px-2.5 text-small font-medium transition-colors",
                  mode === id ? "bg-accent text-on-accent" : "text-ink-muted hover:text-ink",
                )}
              >
                {label}
              </button>
            ))}
          </div>

          <Button size="sm" variant="primary" onClick={() => setAdding((v) => !v)}>
            <Plus /> Tambah kartu
          </Button>
          {hasQuizzes && (
            <Button size="sm" variant="secondary" onClick={handleImport} pending={pending} pendingLabel="Mengimpor…">
              <Download /> Impor dari kuis
            </Button>
          )}
        </div>
      </div>

      {adding && (
        <form onSubmit={handleAdd} className="mt-6 rounded-md border border-rule bg-surface p-5 shadow-float">
          <p className="text-ui font-semibold text-ink">Kartu baru</p>
          <div className="mt-4 flex flex-col gap-4">
            <Field id="fc-front" label="Sisi depan (pertanyaan atau istilah)">
              {(a11y) => (
                <Input
                  {...a11y}
                  value={front}
                  onChange={(e) => setFront(e.target.value)}
                  placeholder="Contoh: Apa syarat graf terhubung memiliki sirkuit Euler?"
                  maxLength={500}
                />
              )}
            </Field>
            <Field id="fc-back" label="Sisi belakang (jawaban atau definisi)">
              {(a11y) => (
                <Textarea
                  {...a11y}
                  value={back}
                  onChange={(e) => setBack(e.target.value)}
                  placeholder="Semua simpulnya berderajat genap."
                  maxLength={2000}
                />
              )}
            </Field>
          </div>
          <div className="mt-4 flex gap-2">
            <Button type="submit" variant="primary" pending={pending} pendingLabel="Menyimpan…">
              Simpan kartu
            </Button>
            <Button type="button" variant="ghost" onClick={() => setAdding(false)}>
              Batal
            </Button>
          </div>
        </form>
      )}

      {mode === "study" ? (
        cards.length === 0 ? (
          <div className="mt-8 rounded-md border border-dashed border-rule bg-surface p-8 text-center sm:p-10">
            <div className="mx-auto grid size-10 place-items-center rounded-sm border border-rule bg-paper text-accent">
              <Layers className="size-5" strokeWidth={1.5} />
            </div>
            <h2 className="mt-4 font-display text-h3 font-semibold text-ink">Belum ada kartu hafalan</h2>
            <p className="mx-auto mt-2 max-w-[46ch] text-body text-ink-muted">
              Tambahkan kartu secara manual, atau impor otomatis dari soal-soal kuis yang sudah kamu buat di mata kuliah
              ini (gratis tanpa panggilan AI tambahan).
            </p>
            <div className="mt-6 flex flex-wrap justify-center gap-2">
              <Button variant="primary" onClick={() => setAdding(true)}>
                <Plus /> Buat kartu pertama
              </Button>
              {hasQuizzes && (
                <Button variant="secondary" onClick={handleImport} pending={pending} pendingLabel="Mengimpor…">
                  <Download /> Impor dari kuis
                </Button>
              )}
            </div>
          </div>
        ) : !current ? (
          <div className="mt-8 rounded-md border border-rule bg-surface p-8 text-center sm:p-10">
            <CheckCircle2 className="mx-auto size-8 text-accent" strokeWidth={1.5} />
            <h2 className="mt-3 font-display text-h3 font-semibold text-ink">Semua kartu hari ini selesai!</h2>
            <p className="mt-1.5 text-body text-ink-muted">
              Kartu akan muncul lagi otomatis sesuai jadwal pengulangan agar hafalanmu bertahan lama.
            </p>
            <div className="mt-5 flex justify-center gap-2">
              <Button variant="secondary" onClick={() => setMode("manage")}>
                Lihat semua kartu ({cards.length})
              </Button>
            </div>
          </div>
        ) : (
          <div className="mt-8">
            <div className="overflow-hidden rounded-md border border-rule bg-surface shadow-float">
              <div className="flex items-center justify-between border-b border-rule bg-paper/60 px-5 py-2.5 font-mono text-meta text-ink-muted">
                <span>{flipped ? "Jawaban" : "Pertanyaan"}</span>
                <span>Tersisa {dueCards.length} kartu</span>
              </div>

              <div className="min-h-[240px] p-6 sm:p-8">
                <p className="font-display text-h3 font-semibold text-ink">{current.front}</p>

                {flipped ? (
                  <div className="page-flip-in mt-6 border-t border-rule pt-6">
                    <p className="whitespace-pre-wrap text-body text-ink">{current.back}</p>
                    {current.citation && (
                      <p className="mt-4 font-mono text-meta text-ink-muted">
                        Sumber: {current.citation.documentTitle} · hlm. {current.citation.page}
                      </p>
                    )}
                  </div>
                ) : (
                  <div className="mt-10">
                    <Button variant="primary" onClick={() => setFlipped(true)}>
                      <RotateCw /> Tampilkan jawaban
                    </Button>
                  </div>
                )}
              </div>

              {flipped && (
                <div className="grid grid-cols-2 gap-2 border-t border-rule bg-paper/50 p-4 sm:grid-cols-4">
                  {RATINGS.map((r) => {
                    const preview = nextReview(
                      {
                        repetitions: current.repetitions,
                        intervalDays: current.intervalDays,
                        easeFactor: current.easeFactor,
                      },
                      r.id,
                    );
                    return (
                      <button
                        key={r.id}
                        type="button"
                        disabled={pending}
                        onClick={() => rate(current, r.id)}
                        className={cn(
                          "flex flex-col items-center rounded-sm border bg-surface px-3 py-2.5 text-center transition-all active:translate-y-px",
                          r.tone,
                        )}
                      >
                        <span className="text-ui font-medium">{r.label}</span>
                        <span className="mt-0.5 font-mono text-meta opacity-80">
                          {formatInterval(preview.intervalDays)}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            <p className="mt-4 hidden items-center gap-1.5 text-meta text-ink-muted sm:flex">
              <Kbd>Space</Kbd> buka jawaban <span aria-hidden>·</span> <Kbd>1</Kbd>–<Kbd>4</Kbd> nilai hafalan
            </p>
          </div>
        )
      ) : (
        <ul className="mt-6 divide-y divide-rule overflow-hidden rounded-md border border-rule bg-surface">
          {cards.length === 0 ? (
            <li className="px-4 py-8 text-center text-ui text-ink-muted">Belum ada kartu.</li>
          ) : (
            cards.map((c) => (
              <li key={c.id} className="flex items-start justify-between gap-4 p-4">
                <div className="min-w-0 flex-1">
                  <p className="text-ui font-medium text-ink">{c.front}</p>
                  <p className="mt-1 line-clamp-2 whitespace-pre-wrap text-small text-ink-muted">{c.back}</p>
                  <p className="mt-2 font-mono text-meta text-ink-muted">
                    {c.due ? "Perlu diulang sekarang" : `Interval ${formatInterval(c.intervalDays)}`}
                    {c.citation ? ` · ${c.citation.documentTitle} hlm. ${c.citation.page}` : ""}
                  </p>
                </div>
                <Button
                  size="icon"
                  variant="ghost"
                  aria-label="Hapus kartu"
                  title="Hapus kartu"
                  onClick={() => handleDelete(c.id)}
                >
                  <Trash2 />
                </Button>
              </li>
            ))
          )}
        </ul>
      )}
    </div>
  );
}
