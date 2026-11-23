import { ArrowRight, CheckCircle2, ShieldCheck } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Hero3DVisual } from "@/components/hero-3d-visual";
import { LandingDemo } from "@/components/landing-demo";
import { RagPipelineVisual } from "@/components/rag-pipeline-visual";
import { Reveal, ScrollProgress } from "@/components/scroll-effects";
import { BrandMark } from "@/components/ui/brand-mark";
import { ThemeToggle } from "@/components/ui/theme-toggle";

export const metadata: Metadata = {
  title: { absolute: "StudyMate — tanya ke materi kuliahmu" },
  description:
    "Unggah PDF slide dan modul kuliah, tanya apa saja, dan dapat jawaban dengan nomor halaman sumbernya. Plus ringkasan dan kuis dari materimu sendiri.",
};

export default function Landing() {
  return (
    <div className="min-h-dvh">
      <header className="sticky top-0 z-30 border-b border-rule bg-paper/95 backdrop-blur-sm">
        <div className="mx-auto flex h-16 max-w-[1180px] items-center justify-between gap-4 px-4 sm:px-8">
          <Link href="/" className="inline-flex items-center gap-2.5 text-ink">
            <BrandMark />
            <span className="text-h3 font-semibold tracking-tight">StudyMate</span>
          </Link>
          <nav className="flex items-center gap-2 sm:gap-3">
            <ThemeToggle className="hidden sm:inline-flex" />
            <Link
              href="/login"
              className="rounded-sm px-3 py-1.5 text-ui font-medium text-ink-muted transition-colors hover:bg-ink/[0.06] hover:text-ink"
            >
              Masuk
            </Link>
            <Link
              href="/register"
              className="inline-flex h-9 items-center rounded-sm bg-accent px-4 text-ui font-medium text-on-accent transition-colors hover:bg-accent-hover"
            >
              Mulai gratis
            </Link>
          </nav>
        </div>
        <ScrollProgress />
      </header>

      <main>
        {/* Hero 2 kolom split: tegas, bersih, objek 3D interaktif langsung terlihat */}
        <section className="border-b border-rule">
          <div className="enter-up mx-auto max-w-[1180px] px-4 py-12 sm:px-8 sm:py-16 lg:py-20">
            <div className="grid items-center gap-10 lg:grid-cols-[minmax(0,1.02fr)_minmax(0,0.98fr)] lg:gap-12">
              <div>
                <p className="font-mono text-meta font-medium text-accent">
                  Ruang belajar mahasiswa · PDF ke jawaban bersitasi
                </p>
                <h1 className="mt-4 font-sans text-[2.25rem] font-semibold leading-[1.12] tracking-tight text-ink sm:text-[2.85rem]">
                  Tanya ke slide dosenmu. Dapat jawaban plus{" "}
                  <span className="font-serif font-normal italic text-accent underline decoration-highlight decoration-4 underline-offset-4">
                    nomor halamannya.
                  </span>
                </h1>
                <p className="mt-4 max-w-[52ch] text-body text-ink-muted">
                  Unggah PDF kuliah per mata kuliah. StudyMate menjawab hanya dari materimu, menyorot kutipan asli di
                  halaman PDF, lalu membuat ringkasan dan kuis latihan.
                </p>
                <div className="mt-7 flex flex-wrap items-center gap-3">
                  <Link
                    href="/register"
                    className="inline-flex h-11 items-center gap-2 rounded-sm bg-accent px-5 text-ui font-medium text-on-accent transition-colors hover:bg-accent-hover"
                  >
                    Mulai belajar gratis <ArrowRight className="size-4" strokeWidth={1.75} aria-hidden />
                  </Link>
                  <Link
                    href="/login"
                    className="inline-flex h-11 items-center rounded-sm border border-rule bg-surface px-5 text-ui font-medium text-ink transition-colors hover:border-ink-muted"
                  >
                    Sudah punya akun? Masuk
                  </Link>
                </div>
              </div>

              <Hero3DVisual />
            </div>
          </div>
        </section>

        {/* Bagian 2: Demo Workspace Interaktif (tegak & tajam agar enak diklik) */}
        <section className="border-b border-rule bg-surface">
          <Reveal className="mx-auto max-w-[1180px] px-4 py-16 sm:px-8 sm:py-20">
            <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
              <div>
                <p className="font-mono text-meta font-medium text-accent">Tampilan workspace</p>
                <h2 className="mt-1.5 font-sans text-h2 font-semibold tracking-tight text-ink">
                  Jawaban, sitasi, dan PDF bekerja di{" "}
                  <span className="font-serif font-normal italic text-accent">satu layar.</span>
                </h2>
              </div>
              <p className="max-w-[40ch] text-ui text-ink-muted">
                Coba pindah tab Tanya, Ringkasan, atau Kuis—lalu klik angka sitasi untuk membuka halaman sumbernya.
              </p>
            </div>
            <LandingDemo />
          </Reveal>
        </section>

        {/* Bagian 3: Pipeline RAG Interaktif dengan animasi aliran */}
        <section className="mx-auto max-w-[1180px] px-4 py-16 sm:px-8 sm:py-24">
          <Reveal>
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div className="max-w-[58ch]">
                <p className="font-mono text-meta font-medium text-accent">Alur mesin RAG</p>
                <h2 className="mt-1.5 font-sans text-h2 font-semibold tracking-tight text-ink">
                  Dari file PDF mentah jadi jawaban yang bisa{" "}
                  <span className="font-serif font-normal italic text-accent">dicek langsung.</span>
                </h2>
              </div>
              <p className="max-w-[40ch] text-ui text-ink-muted">
                Pilih tiap tahap untuk melihat bagaimana materimu diproses tanpa mengarang kutipan.
              </p>
            </div>

            <div className="mt-8">
              <RagPipelineVisual />
            </div>
          </Reveal>
        </section>

        {/* Bagian 4: Prinsip anti-halusinasi */}
        <section className="border-t border-rule bg-surface">
          <Reveal className="mx-auto max-w-[1180px] px-4 py-16 sm:px-8 sm:py-24">
            <div className="grid gap-10 lg:grid-cols-[minmax(0,0.85fr)_minmax(0,1.15fr)] lg:items-center">
              <div>
                <span className="inline-flex items-center gap-1.5 font-mono text-meta font-medium text-accent">
                  <ShieldCheck className="size-4" strokeWidth={1.75} aria-hidden />
                  Tanpa mengarang
                </span>
                <h2 className="mt-3 font-sans text-h2 font-semibold tracking-tight text-ink">
                  Kalau tidak ada di materi, ia bilang tidak ada.
                </h2>
                <p className="mt-3 text-body text-ink-muted">
                  StudyMate memisahkan tegas antara jawaban yang bersumber dari slide dosenmu dan jawaban pengetahuan
                  umum.
                </p>
                <ul className="mt-6 space-y-2.5 text-ui text-ink">
                  {[
                    "Setiap sitasi membuka PDF tepat di halaman dan kalimatnya",
                    "Data privat per akun — tidak pernah tercampur antar mahasiswa",
                    "Kuis pilihan ganda & isian singkat otomatis dari PDF",
                  ].map((item) => (
                    <li key={item} className="flex items-start gap-2.5">
                      <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-accent" strokeWidth={1.75} aria-hidden />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="rounded-md border border-accent/30 bg-paper p-5 transition-colors hover:border-accent">
                  <span className="inline-flex rounded-full bg-accent-soft px-2.5 py-0.5 font-mono text-meta font-medium text-accent">
                    Dari materi · hlm. 22
                  </span>
                  <p className="mt-3 text-ui font-medium text-ink">
                    Sirkuit Euler hanya ada jika setiap simpul berderajat genap.
                  </p>
                  <p className="mt-3 rounded-sm border border-rule bg-surface p-3 text-small italic text-ink">
                    <mark className="rounded-sm bg-highlight px-0.5 text-[#0f172a]">
                      &ldquo;Graf terhubung memiliki sirkuit Euler jika dan hanya jika setiap simpulnya berderajat
                      genap.&rdquo;
                    </mark>
                  </p>
                </div>

                <div className="rounded-md border border-rule bg-paper p-5 transition-colors hover:border-ink-muted">
                  <span className="inline-flex rounded-full border border-rule bg-surface px-2.5 py-0.5 font-mono text-meta text-ink-muted">
                    Tidak ada di materi
                  </span>
                  <p className="mt-3 text-ui text-ink">
                    Aku tidak menemukan pembahasan graf berarah di materi kamu.
                  </p>
                  <span className="mt-4 inline-flex h-8 items-center rounded-sm border border-rule bg-surface px-3 text-small font-medium text-ink">
                    Jawab dari pengetahuan umum
                  </span>
                  <p className="mt-3 font-mono text-meta text-ink-muted">
                    Selalu diberi label &ldquo;Di luar materi&rdquo;.
                  </p>
                </div>
              </div>
            </div>
          </Reveal>
        </section>

        {/* Penutup bersih tanpa banner biru generik */}
        <section className="border-t border-rule">
          <div className="mx-auto flex max-w-[1180px] flex-wrap items-end justify-between gap-6 px-4 py-16 sm:px-8 sm:py-20">
            <div className="max-w-[52ch]">
              <p className="font-mono text-meta font-medium text-accent">Siap dipakai untuk UTS & UAS</p>
              <h2 className="mt-2 font-sans text-h2 font-semibold tracking-tight text-ink">
                Mulai dari satu mata kuliah yang paling bikin pusing.
              </h2>
            </div>
            <Link
              href="/register"
              className="inline-flex h-11 items-center gap-2 rounded-sm bg-accent px-5 text-ui font-medium text-on-accent transition-colors hover:bg-accent-hover"
            >
              Buat akun gratis <ArrowRight className="size-4" strokeWidth={1.75} aria-hidden />
            </Link>
          </div>
        </section>
      </main>

      <footer className="border-t border-rule bg-surface">
        <div className="mx-auto flex max-w-[1180px] flex-wrap items-center justify-between gap-4 px-4 py-8 sm:px-8">
          <div className="flex items-center gap-2.5">
            <BrandMark className="size-5" />
            <p className="font-mono text-meta text-ink-muted">StudyMate · ruang belajar mahasiswa</p>
          </div>
          <div className="flex items-center gap-4 text-small text-ink-muted">
            <Link href="/privacy" className="hover:text-ink">
              Privasi
            </Link>
            <Link href="/terms" className="hover:text-ink">
              Ketentuan
            </Link>
            <ThemeToggle className="sm:hidden" />
          </div>
        </div>
      </footer>
    </div>
  );
}
