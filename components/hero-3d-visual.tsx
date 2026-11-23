"use client";

import Image from "next/image";
import { useState } from "react";
import { cn } from "@/lib/cn";

const HOTSPOTS = [
  {
    id: "pdf",
    num: "1",
    label: "Ekstraksi PDF per halaman",
    detail: "Slide & modul diekstrak bersih per halaman; header berulang dibuang otomatis.",
    pos: "left-[24%] top-[24%]",
  },
  {
    id: "cite",
    num: "2",
    label: "Sorotan sitasi asli",
    detail: "Setiap klaim menunjuk nomor halaman dan menyorot kalimat sumbernya di PDF.",
    pos: "left-[66%] top-[44%]",
  },
  {
    id: "quiz",
    num: "3",
    label: "Kuis dari materimu",
    detail: "Pilihan ganda & isian singkat otomatis dengan pembahasan bersitasi.",
    pos: "left-[75%] top-[74%]",
  },
] as const;

/**
 * Visual 3D interaktif di sisi kanan hero.
 * Merespons posisi kursor dengan perspektif 3D halus + 3 pin angka minimalis yang tidak menutupi objek.
 */
export function Hero3DVisual() {
  const [tilt, setTilt] = useState({ rx: 2, ry: -4 });
  const [activeId, setActiveId] = useState<(typeof HOTSPOTS)[number]["id"]>("cite");

  const active = HOTSPOTS.find((h) => h.id === activeId) ?? HOTSPOTS[1]!;

  return (
    <div
      className="mx-auto w-full max-w-[560px]"
      style={{ perspective: "1200px" }}
      onMouseMove={(e) => {
        const rect = e.currentTarget.getBoundingClientRect();
        const px = (e.clientX - rect.left) / rect.width;
        const py = (e.clientY - rect.top) / rect.height;
        setTilt({
          rx: (0.5 - py) * 10,
          ry: (px - 0.5) * 12,
        });
      }}
      onMouseLeave={() => setTilt({ rx: 2, ry: -4 })}
    >
      <div
        className="relative overflow-hidden rounded-md border border-rule bg-surface shadow-float transition-transform duration-200 ease-out"
        style={{
          transformStyle: "preserve-3d",
          transform: `rotateX(${tilt.rx.toFixed(2)}deg) rotateY(${tilt.ry.toFixed(2)}deg)`,
        }}
      >
        <div className="relative aspect-[4/3] w-full overflow-hidden bg-surface">
          <Image
            src="/hero-3d-study.jpg"
            alt="Ilustrasi 3D slide kuliah PDF dengan sorotan sitasi dan kuis StudyMate"
            fill
            priority
            sizes="(max-width: 1024px) 100vw, 560px"
            className="theme-img-light object-cover transition-transform duration-300 ease-out"
            style={{
              transform: `scale(1.03) translate3d(${(-tilt.ry * 0.5).toFixed(1)}px, ${(tilt.rx * 0.5).toFixed(1)}px, 0)`,
            }}
          />
          <Image
            src="/hero-3d-study-dark.jpg"
            alt="Ilustrasi 3D slide kuliah PDF dengan sorotan sitasi dan kuis StudyMate"
            fill
            priority
            sizes="(max-width: 1024px) 100vw, 560px"
            className="theme-img-dark object-cover transition-transform duration-300 ease-out"
            style={{
              transform: `scale(1.03) translate3d(${(-tilt.ry * 0.5).toFixed(1)}px, ${(tilt.rx * 0.5).toFixed(1)}px, 0)`,
            }}
          />

          {/* 3 pin angka minimalis — presisi, tidak menutupi render 3D */}
          {HOTSPOTS.map((spot) => {
            const isSelected = spot.id === activeId;
            return (
              <button
                key={spot.id}
                type="button"
                aria-label={spot.label}
                aria-pressed={isSelected}
                onClick={() => setActiveId(spot.id)}
                onMouseEnter={() => setActiveId(spot.id)}
                className={cn(
                  "absolute z-10 grid size-7 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full border font-mono text-meta font-semibold shadow-float transition-all duration-150",
                  spot.pos,
                  isSelected
                    ? "scale-110 border-accent bg-accent text-on-accent"
                    : "border-rule bg-surface text-ink hover:scale-105 hover:border-accent",
                )}
              >
                {spot.num}
              </button>
            );
          })}
        </div>

        {/* Detail tahap yang dipilih */}
        <div className="flex items-center justify-between gap-4 border-t border-rule bg-surface px-4 py-3">
          <div className="min-w-0">
            <p className="font-mono text-meta font-medium text-accent">
              0{active.num} · {active.label}
            </p>
            <p className="mt-0.5 text-small text-ink-muted">{active.detail}</p>
          </div>
        </div>
      </div>
    </div>
  );
}
