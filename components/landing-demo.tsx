"use client";

import { Check, FileText, ListChecks, MessageSquareText } from "lucide-react";
import { useState } from "react";
import { CourseSwatch } from "@/components/ui/misc";
import { CitationMark, SourceList, type CitationData } from "@/components/workspace/citation";
import { cn } from "@/lib/cn";

type Tab = "chat" | "summary" | "quiz";

const CITATIONS: CitationData[] = [
  {
    n: 1,
    documentTitle: "Bab3-Graf.pdf",
    page: 22,
    quote: "Graf terhubung memiliki sirkuit Euler jika dan hanya jika setiap simpulnya berderajat genap.",
  },
  {
    n: 2,
    documentTitle: "Bab3-Graf.pdf",
    page: 23,
    quote: "Graf terhubung memiliki lintasan Euler jika dan hanya jika tepat nol atau dua simpulnya berderajat ganjil.",
  },
];

const PAGES: Record<number, { heading: string; highlight: string; before: number; after: number }> = {
  9: {
    heading: "2. Definisi Pohon",
    highlight: "Pohon adalah graf tak-berarah terhubung yang tidak mengandung sirkuit. Pohon dengan n simpul selalu memiliki tepat n − 1 sisi.",
    before: 2,
    after: 6,
  },
  11: {
    heading: "3. Algoritma Kruskal",
    highlight: "Kruskal memilih sisi berbobot terkecil secara bertahap yang tidak membentuk sirkuit hingga terpilih n − 1 sisi.",
    before: 3,
    after: 5,
  },
  22: {
    heading: "6. Sirkuit Euler",
    highlight: "Graf terhubung memiliki sirkuit Euler jika dan hanya jika setiap simpulnya berderajat genap.",
    before: 3,
    after: 6,
  },
  23: {
    heading: "6.1 Lintasan Euler",
    highlight: "Graf terhubung memiliki lintasan Euler jika dan hanya jika tepat nol atau dua simpulnya berderajat ganjil.",
    before: 2,
    after: 6,
  },
};

export function LandingDemo() {
  const [tab, setTab] = useState<Tab>("chat");
  const [activePage, setActivePage] = useState<number>(22);
  const [pickedOption, setPickedOption] = useState<number | null>(1);

  const page = PAGES[activePage] ?? PAGES[22]!;
  const docName = activePage <= 15 ? "Bab4-Pohon.pdf" : "Bab3-Graf.pdf";
  const totalPages = activePage <= 15 ? 38 : 42;

  function switchTab(next: Tab) {
    setTab(next);
    if (next === "chat") setActivePage(22);
    if (next === "summary") setActivePage(9);
    if (next === "quiz") setActivePage(9);
  }

  return (
    <div className="overflow-hidden rounded-md border border-rule bg-surface shadow-[0_12px_36px_-18px_rgb(26_26_24/0.14)]">
      {/* Bar atas workspace */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-rule bg-paper/60 px-4 py-2.5">
        <div className="flex items-center gap-2.5">
          <CourseSwatch color="hijau" />
          <span className="rounded-sm border border-rule bg-surface px-1.5 py-0.5 font-mono text-meta text-ink-muted">
            IF2120
          </span>
          <span className="text-ui font-medium text-ink">Matematika Diskrit</span>
        </div>

        <div role="tablist" aria-label="Contoh fitur StudyMate" className="flex items-center gap-1 rounded-sm border border-rule bg-surface p-0.5">
          {(
            [
              ["chat", "Tanya & Sitasi", MessageSquareText],
              ["summary", "Ringkasan", FileText],
              ["quiz", "Kuis", ListChecks],
            ] as const
          ).map(([id, label, Icon]) => {
            const active = tab === id;
            return (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => switchTab(id)}
                className={cn(
                  "inline-flex h-7 items-center gap-1.5 rounded-sm px-2.5 text-small font-medium transition-colors",
                  active ? "bg-accent text-on-accent" : "text-ink-muted hover:text-ink",
                )}
              >
                <Icon className="size-3.5" strokeWidth={1.5} aria-hidden />
                {label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Isi 3 kolom */}
      <div className="grid md:grid-cols-[210px_minmax(0,1fr)] lg:grid-cols-[210px_minmax(0,1fr)_310px]">
        {/* Sidebar materi */}
        <div className="hidden border-r border-rule bg-surface p-4 md:block">
          <p className="font-mono text-meta text-ink-muted">Materi · 3</p>
          <ul className="mt-2.5 divide-y divide-rule border-t border-rule">
            {[
              { name: "Bab3-Graf.pdf", pages: "42 hlm.", target: 22 },
              { name: "Bab4-Pohon.pdf", pages: "38 hlm.", target: 9 },
              { name: "Latihan-UTS.pdf", pages: "6 hlm.", target: 11 },
            ].map((doc) => {
              const selectedDoc = doc.name === docName;
              return (
                <li key={doc.name}>
                  <button
                    type="button"
                    onClick={() => setActivePage(doc.target)}
                    className={cn(
                      "flex w-full flex-col py-2.5 text-left transition-colors hover:text-accent",
                      selectedDoc && "text-accent",
                    )}
                  >
                    <span className="truncate text-ui font-medium">{doc.name}</span>
                    <span className="font-mono text-meta text-ink-muted">{doc.pages} · Siap</span>
                  </button>
                </li>
              );
            })}
          </ul>
          <p className="mt-4 rounded-sm bg-paper px-2.5 py-2 font-mono text-meta text-ink-muted">
            3/3 materi aktif di chat
          </p>
        </div>

        {/* Area tengah */}
        <div className="bg-paper p-5 sm:p-6">
          {tab === "chat" && (
            <div>
              <div className="rounded-md border border-rule bg-surface px-4 py-3">
                <p className="font-mono text-meta text-ink-muted">Kamu</p>
                <p className="mt-1 text-ui text-ink">
                  Kapan graf punya sirkuit Euler, dan bedanya dengan lintasan Euler?
                </p>
              </div>
              <p className="mt-5 font-mono text-meta text-ink-muted">Dari 2 kutipan · 1 dokumen</p>
              <div className="mt-2 border-l-2 border-accent/40 pl-4 text-body text-ink">
                <p>
                  Graf terhubung punya <strong className="font-semibold">sirkuit Euler</strong> jika setiap simpulnya
                  berderajat genap
                  <CitationMark citation={CITATIONS[0]!} onOpen={(c) => setActivePage(c.page)} />. Kalau tepat dua
                  simpul berderajat ganjil, yang ada hanya <strong className="font-semibold">lintasan Euler</strong>
                  <CitationMark citation={CITATIONS[1]!} onOpen={(c) => setActivePage(c.page)} />.
                </p>
                <SourceList citations={CITATIONS} onOpen={(c) => setActivePage(c.page)} />
              </div>
              <p className="mt-4 font-mono text-meta text-ink-muted">
                Klik nomor sitasi [1] atau [2] untuk pindah halaman di panel kanan.
              </p>
            </div>
          )}

          {tab === "summary" && (
            <div>
              <p className="font-mono text-meta text-ink-muted">Ringkasan · Bab4-Pohon.pdf</p>
              <h3 className="mt-1.5 font-display text-h3 text-ink">Pohon & Pohon Merentang Minimum</h3>
              <ul className="mt-4 space-y-3 border-l-2 border-accent/40 pl-4 text-body text-ink">
                <li>
                  Graf tak-berarah terhubung tanpa sirkuit, dengan <strong className="font-semibold">n − 1 sisi</strong>{" "}
                  untuk n simpul{" "}
                  <button
                    type="button"
                    onClick={() => setActivePage(9)}
                    className="rounded-sm bg-accent-soft px-1.5 py-0.5 font-mono text-meta text-accent hover:bg-accent hover:text-on-accent"
                  >
                    hlm. 9
                  </button>
                </li>
                <li>
                  <strong className="font-semibold">Algoritma Kruskal</strong> memilih sisi berbobot terkecil secara
                  bertahap tanpa membentuk sirkuit{" "}
                  <button
                    type="button"
                    onClick={() => setActivePage(11)}
                    className="rounded-sm bg-accent-soft px-1.5 py-0.5 font-mono text-meta text-accent hover:bg-accent hover:text-on-accent"
                  >
                    hlm. 11
                  </button>
                </li>
              </ul>
              <p className="mt-5 font-mono text-meta text-ink-muted">
                Klik nomor halaman untuk melihat kutipan aslinya di PDF.
              </p>
            </div>
          )}

          {tab === "quiz" && (
            <div>
              <div className="flex items-baseline justify-between">
                <p className="font-mono text-meta text-ink-muted">Soal 4 / 10 · Sedang</p>
                {pickedOption !== null && (
                  <p className={cn("font-mono text-meta", pickedOption === 1 ? "text-accent" : "text-danger")}>
                    {pickedOption === 1 ? "Benar" : "Kurang tepat — kunci B"}
                  </p>
                )}
              </div>
              <p className="mt-2 font-display text-h3 text-ink">Pohon dengan 12 simpul memiliki berapa sisi?</p>
              <div className="mt-4 grid grid-cols-2 gap-2">
                {["10", "11", "12", "13"].map((opt, i) => {
                  const chosen = pickedOption === i;
                  const correct = i === 1;
                  return (
                    <button
                      key={opt}
                      type="button"
                      onClick={() => {
                        setPickedOption(i);
                        setActivePage(9);
                      }}
                      className={cn(
                        "flex items-center justify-between rounded-sm border bg-surface px-3 py-2 text-left text-ui transition-colors",
                        chosen && correct
                          ? "border-accent bg-accent-soft text-ink"
                          : chosen
                            ? "border-danger bg-danger-soft text-ink"
                            : "border-rule text-ink hover:border-ink-muted",
                      )}
                    >
                      <span className="flex items-center gap-2.5">
                        <span className="font-mono text-meta text-ink-muted">{"ABCD"[i]}</span>
                        <span>{opt}</span>
                      </span>
                      {chosen && correct && <Check className="size-4 text-accent" strokeWidth={1.5} />}
                    </button>
                  );
                })}
              </div>
              {pickedOption !== null && (
                <p className="mt-4 border-l-2 border-rule pl-3 text-small text-ink-muted">
                  Pohon dengan n simpul selalu memiliki n − 1 sisi, jadi 12 − 1 = 11 sisi{" "}
                  <button
                    type="button"
                    onClick={() => setActivePage(9)}
                    className="font-mono text-meta text-accent underline underline-offset-2"
                  >
                    (Bab4-Pohon.pdf · hlm. 9)
                  </button>
                  .
                </p>
              )}
            </div>
          )}
        </div>

        {/* Panel kanan: preview PDF interaktif dengan sapuan stabilo */}
        <div className="hidden border-l border-rule bg-paper/70 p-4 lg:flex lg:flex-col">
          <div className="flex items-center justify-between font-mono text-meta text-ink-muted">
            <span className="truncate">{docName}</span>
            <span className="shrink-0">
              hlm. {activePage} / {totalPages}
            </span>
          </div>
          <div
            key={activePage}
            className="page-flip-in mt-3 flex-1 rounded-sm border border-rule bg-surface p-4 shadow-float"
          >
            <p className="text-small font-semibold text-ink">{page.heading}</p>
            <PageLines count={page.before} />
            <p className="mt-2.5 text-small leading-relaxed text-ink">
              <mark className="highlight-sweep rounded-sm px-0.5 text-[#0f172a] dark:text-ink">{page.highlight}</mark>
            </p>
            <PageLines count={page.after} />
          </div>
        </div>
      </div>
    </div>
  );
}

function PageLines({ count }: { count: number }) {
  return (
    <div className="mt-2.5 flex flex-col gap-1.5" aria-hidden>
      {Array.from({ length: count }, (_, i) => (
        <span key={i} className="block h-1.5 rounded-full bg-rule" style={{ width: `${68 + ((i * 29) % 30)}%` }} />
      ))}
    </div>
  );
}
