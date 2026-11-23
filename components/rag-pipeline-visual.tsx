"use client";

import { BookOpenCheck, FileUp, Layers, Search } from "lucide-react";
import { useState } from "react";
import { cn } from "@/lib/cn";

const STEPS = [
  {
    id: "upload",
    label: "01 · Unggah PDF",
    title: "Ekstraksi teks per halaman",
    desc: "Setiap halaman slide atau modul diekstrak bersih. Header/footer berulang otomatis dibuang, kata terpotong tanda hubung disambung, dan PDF hasil scan langsung terdeteksi.",
    metric: "50 halaman < 5 detik",
    icon: FileUp,
  },
  {
    id: "chunk",
    label: "02 · Chunk & Indeks",
    title: "Potongan konteks cerdas + pgvector",
    desc: "Materi dipecah ~650 token tanpa memotong tengah kalimat, lengkap dengan nomor halaman asal, lalu diindeks untuk pencarian kata kunci (FTS) sekaligus vektor semantik.",
    metric: "Overlap 15% · page-aware",
    icon: Layers,
  },
  {
    id: "search",
    label: "03 · Hybrid Retrieval",
    title: "Gabungan Full-Text + Vektor (RRF)",
    desc: "Saat kamu bertanya, sistem menjalankan pencarian kata kunci dan makna secara paralel lalu menggabungkan peringkatnya dengan Reciprocal Rank Fusion.",
    metric: "Recall@6 = 1.00 di uji eval",
    icon: Search,
  },
  {
    id: "cite",
    label: "04 · Sitasi Asli",
    title: "Kutipan dipilih kode, bukan dikarang",
    desc: "Model hanya merujuk nomor sumber. Kode mencocokkan kalimat asli di halaman PDF sehingga saat angka sitasi diklik, viewer langsung melompat dan menyorot kalimatnya.",
    metric: "0% kutipan karangan",
    icon: BookOpenCheck,
  },
] as const;

export function RagPipelineVisual() {
  const [active, setActive] = useState(0);
  const current = STEPS[active]!;

  return (
    <div className="overflow-hidden rounded-md border border-rule bg-surface p-6 shadow-float sm:p-8">
      {/* Jalur node + aliran pulsa SVG */}
      <div className="relative">
        <svg
          aria-hidden
          className="pointer-events-none absolute left-0 top-7 hidden h-4 w-full md:block"
          preserveAspectRatio="none"
          viewBox="0 0 1000 16"
        >
          <line x1="80" y1="8" x2="920" y2="8" stroke="var(--rule)" strokeWidth="2" />
          <line
            x1="80"
            y1="8"
            x2="920"
            y2="8"
            stroke="var(--accent)"
            strokeWidth="2.5"
            className="animate-pulse-flow"
          />
        </svg>

        <div className="relative z-10 grid gap-3 sm:grid-cols-2 md:grid-cols-4">
          {STEPS.map((step, idx) => {
            const Icon = step.icon;
            const isActive = idx === active;
            return (
              <button
                key={step.id}
                type="button"
                onClick={() => setActive(idx)}
                className={cn(
                  "group flex flex-col items-start rounded-md border p-4 text-left transition-all duration-200",
                  isActive
                    ? "-translate-y-0.5 border-accent bg-accent-soft/60 shadow-[0_8px_24px_-12px_rgb(37_99_235/0.35)]"
                    : "border-rule bg-paper/70 hover:-translate-y-0.5 hover:border-accent/40 hover:bg-surface",
                )}
              >
                <span
                  className={cn(
                    "grid size-9 place-items-center rounded-sm transition-colors",
                    isActive ? "bg-accent text-on-accent" : "border border-rule bg-surface text-accent",
                  )}
                >
                  <Icon className="size-4" strokeWidth={1.75} />
                </span>
                <span className="mt-3 font-mono text-meta text-ink-muted">{step.label}</span>
                <span className="mt-1 text-ui font-semibold text-ink">{step.title}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Panel detail tahap aktif */}
      <div className="mt-6 flex flex-wrap items-center justify-between gap-4 rounded-md border border-rule bg-paper/70 px-5 py-4">
        <div className="max-w-[64ch]">
          <p className="font-mono text-meta text-accent">{current.label}</p>
          <p className="mt-1 text-body text-ink">{current.desc}</p>
        </div>
        <span className="shrink-0 rounded-full border border-accent/30 bg-accent-soft px-3.5 py-1.5 font-mono text-meta font-medium text-accent">
          {current.metric}
        </span>
      </div>
    </div>
  );
}
