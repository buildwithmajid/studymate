import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import { CourseSwatch } from "@/components/ui/misc";
import { ThemeToggle } from "@/components/ui/theme-toggle";
import { CitationMark, SourceList, type CitationData } from "@/components/workspace/citation";

export const metadata: Metadata = {
  title: { absolute: "StudyMate — tanya ke materi kuliahmu" },
  description:
    "Unggah PDF slide dan modul kuliah, tanya apa saja, dan dapat jawaban dengan nomor halaman sumbernya. Plus ringkasan dan kuis dari materimu sendiri.",
};

const c1: CitationData = {
  n: 1,
  documentTitle: "Bab3-Graf.pdf",
  page: 22,
  quote: "Graf terhubung memiliki sirkuit Euler jika dan hanya jika setiap simpulnya berderajat genap.",
};
const c2: CitationData = {
  n: 2,
  documentTitle: "Bab3-Graf.pdf",
  page: 23,
  quote: "Graf terhubung memiliki lintasan Euler jika dan hanya jika tepat nol atau dua simpulnya berderajat ganjil.",
};

export default function Landing() {
  return (
    <div className="min-h-dvh">
      <header className="border-b border-rule">
        <div className="mx-auto flex h-14 max-w-[1120px] items-center justify-between gap-4 px-4 sm:px-8">
          <span className="font-display text-h3 text-ink">StudyMate</span>
          <nav className="flex items-center gap-2 sm:gap-3">
            <ThemeToggle className="hidden sm:inline-flex" />
            <Link href="/login" className="rounded-sm px-2.5 py-1.5 text-ui font-medium text-ink hover:bg-ink/5">
              Masuk
            </Link>
            <Link
              href="/register"
              className="inline-flex h-9 items-center rounded-sm bg-accent px-3.5 text-ui font-medium text-on-accent hover:bg-accent-hover"
            >
              Mulai gratis
            </Link>
          </nav>
        </div>
      </header>

      <main>
        {/* Hero */}
        <section className="mx-auto max-w-[1120px] px-4 pb-12 pt-16 sm:px-8 sm:pt-24">
          <h1 className="max-w-[18ch] font-display text-h1 text-ink">
            Tanya ke slide dosenmu. Dapat jawaban plus nomor halamannya.
          </h1>
          <p className="mt-5 max-w-[56ch] text-body text-ink-muted">
            StudyMate membaca PDF kuliahmu, menjawab hanya dari materi itu, dan menunjukkan halaman sumbernya. Kalau
            jawabannya tidak ada di materi, ia bilang tidak ada.
          </p>
          <div className="mt-8 flex flex-wrap items-center gap-3">
            <Link
              href="/register"
              className="inline-flex h-10 items-center rounded-sm bg-accent px-4 text-ui font-medium text-on-accent hover:bg-accent-hover"
            >
              Mulai gratis
            </Link>
            <Link href="/login" className="text-ui font-medium text-accent underline decoration-accent/40 underline-offset-4 hover:decoration-accent">
              Sudah punya akun? Masuk
            </Link>
          </div>
        </section>

        {/* Potongan workspace — komponen asli aplikasi dengan contoh isi */}
        <section aria-label="Contoh tampilan" className="mx-auto max-w-[1120px] px-4 sm:px-8">
          <div className="overflow-hidden rounded-md border border-rule bg-surface">
            <div className="flex items-center gap-2 border-b border-rule px-4 py-2.5">
              <CourseSwatch color="hijau" />
              <span className="font-mono text-meta text-ink-muted">IF2120 · Matematika Diskrit</span>
            </div>
            <div className="grid md:grid-cols-[220px_minmax(0,1fr)] lg:grid-cols-[220px_minmax(0,1fr)_300px]">
              <div className="hidden border-r border-rule p-4 md:block">
                <p className="font-mono text-meta text-ink-muted">Materi · 3</p>
                <ul className="mt-2 border-t border-rule">
                  {[
                    ["Bab3-Graf.pdf", "42 hlm."],
                    ["Bab4-Pohon.pdf", "38 hlm."],
                    ["Latihan-UTS.pdf", "6 hlm."],
                  ].map(([t, p]) => (
                    <li key={t} className="border-b border-rule py-2">
                      <p className="truncate text-ui text-ink">{t}</p>
                      <p className="font-mono text-meta text-ink-muted">{p}</p>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="bg-paper p-4 sm:p-6">
                <p className="ml-auto w-fit max-w-[85%] rounded-md bg-surface px-3 py-2 text-ui text-ink">
                  Kapan graf punya sirkuit Euler, dan bedanya dengan lintasan Euler?
                </p>
                <p className="mt-6 font-mono text-meta text-ink-muted">Dari 2 kutipan · 1 dokumen</p>
                <div className="mt-2 border-l-2 border-rule pl-4 text-body text-ink">
                  <p>
                    Graf terhubung punya <strong className="font-semibold">sirkuit Euler</strong> jika setiap simpulnya
                    berderajat genap
                    <CitationMark citation={c1} />. Kalau tepat dua simpul berderajat ganjil, yang ada hanya{" "}
                    <strong className="font-semibold">lintasan Euler</strong>
                    <CitationMark citation={c2} />.
                  </p>
                  <SourceList citations={[c1, c2]} />
                </div>
                <p className="mt-3 font-mono text-meta text-ink-muted">Arahkan kursor ke angka sitasi.</p>
              </div>

              <div className="hidden border-l border-rule bg-paper p-4 lg:block" aria-hidden>
                <p className="font-mono text-meta text-ink-muted">Bab3-Graf.pdf · hlm. 22 / 42</p>
                <div className="mt-3 rounded-sm bg-surface p-4 shadow-float">
                  <p className="text-[11px] font-semibold leading-4 text-ink">6. Sirkuit Euler</p>
                  <PageLines count={3} />
                  <p className="mt-2 text-[11px] leading-4 text-ink">
                    <mark className="bg-highlight text-ink">
                      Graf terhubung memiliki sirkuit Euler jika dan hanya jika setiap simpulnya berderajat genap.
                    </mark>
                  </p>
                  <PageLines count={7} />
                </div>
              </div>
            </div>
          </div>
        </section>

        <Feature
          n="01"
          title="Setiap jawaban bisa dicek."
          body="Nomor sitasi membuka PDF tepat di halamannya, dengan kalimat sumbernya disorot. Kutipan diambil dari teks materi, bukan dikarang model."
        >
          <div className="rounded-md border border-rule bg-surface p-5">
            <p className="font-mono text-meta text-ink-muted">Bab3-Graf.pdf · hlm. 23</p>
            <p className="mt-2 font-display text-body italic text-ink">
              <mark className="bg-highlight text-ink">&ldquo;{c2.quote}&rdquo;</mark>
            </p>
            <div className="mt-5 border-t border-rule pt-4">
              <p className="font-mono text-meta text-ink-muted">Kalau tidak ada di materi</p>
              <p className="mt-1 text-ui text-ink">Aku tidak menemukan ini di materi kamu.</p>
              <span className="mt-3 inline-flex h-7 items-center rounded-sm border border-rule px-2.5 text-small font-medium text-ink">
                Jawab dari pengetahuan umum
              </span>
            </div>
          </div>
        </Feature>

        <Feature
          n="02"
          title="Ringkasan dengan nomor halaman."
          body="Satu klik untuk ringkasan per dokumen: definisi, syarat, dan istilah yang sering tertukar. Setiap poin menunjuk halaman asalnya."
          flip
        >
          <div className="rounded-md border border-rule bg-surface p-5 text-ui text-ink">
            <p className="font-semibold">Pohon</p>
            <ul className="mt-2 list-disc space-y-1.5 pl-5">
              <li>
                Graf terhubung tanpa sirkuit <PageRef n={9} />
              </li>
              <li>
                Pohon dengan n simpul selalu punya n − 1 sisi <PageRef n={9} />
              </li>
              <li>
                Kruskal memilih sisi termurah yang tidak membentuk sirkuit <PageRef n={11} />
              </li>
            </ul>
          </div>
        </Feature>

        <Feature
          n="03"
          title="Kuis dari materimu sendiri."
          body="Pilihan ganda atau isian singkat, tingkat kesulitan bisa dipilih. Pembahasan setiap soal menyertakan sitasi, jadi kamu tahu harus membaca ulang halaman mana."
        >
          <div className="rounded-md border border-rule bg-surface p-5">
            <div className="flex items-baseline justify-between">
              <p className="font-mono text-meta text-ink-muted">Soal 4 / 10</p>
              <p className="font-mono text-meta text-accent">Benar</p>
            </div>
            <p className="mt-2 font-display text-h3 text-ink">Pohon dengan 12 simpul memiliki berapa sisi?</p>
            <div className="mt-4 flex flex-col gap-1.5">
              {["10", "11", "12", "13"].map((o, i) => (
                <div
                  key={o}
                  className={
                    i === 1
                      ? "flex items-center gap-3 rounded-sm border border-accent bg-accent-soft px-3 py-2 text-ui text-ink"
                      : "flex items-center gap-3 rounded-sm border border-rule px-3 py-2 text-ui text-ink"
                  }
                >
                  <span className="font-mono text-meta text-ink-muted">{"ABCD"[i]}</span>
                  {o}
                </div>
              ))}
            </div>
          </div>
        </Feature>

        <section className="mx-auto max-w-[1120px] border-t border-rule px-4 py-20 sm:px-8">
          <h2 className="max-w-[24ch] font-display text-h2 text-ink">Mulai dari satu mata kuliah yang paling bikin pusing.</h2>
          <Link
            href="/register"
            className="mt-6 inline-flex h-10 items-center rounded-sm bg-accent px-4 text-ui font-medium text-on-accent hover:bg-accent-hover"
          >
            Buat akun gratis
          </Link>
        </section>
      </main>

      <footer className="border-t border-rule">
        <div className="mx-auto flex max-w-[1120px] flex-wrap items-center justify-between gap-3 px-4 py-8 sm:px-8">
          <p className="font-mono text-meta text-ink-muted">StudyMate · proyek portfolio</p>
          <ThemeToggle className="sm:hidden" />
        </div>
      </footer>
    </div>
  );
}

function Feature({ n, title, body, children, flip }: { n: string; title: string; body: string; children: ReactNode; flip?: boolean }) {
  return (
    <section className="mx-auto max-w-[1120px] px-4 py-16 sm:px-8 sm:py-24">
      <div className="grid items-center gap-8 md:grid-cols-2 md:gap-16">
        <div className={flip ? "md:order-2" : undefined}>
          <p className="font-mono text-meta text-ink-muted">{n}</p>
          <h2 className="mt-2 font-display text-h2 text-ink">{title}</h2>
          <p className="mt-3 max-w-[46ch] text-body text-ink-muted">{body}</p>
        </div>
        <div className={flip ? "md:order-1" : undefined}>{children}</div>
      </div>
    </section>
  );
}

function PageRef({ n }: { n: number }) {
  return <span className="font-mono text-meta text-accent">hlm. {n}</span>;
}

function PageLines({ count }: { count: number }) {
  return (
    <div className="mt-2 flex flex-col gap-1.5">
      {Array.from({ length: count }, (_, i) => (
        <span key={i} className="block h-1.5 rounded-full bg-rule" style={{ width: `${70 + ((i * 37) % 30)}%` }} />
      ))}
    </div>
  );
}
