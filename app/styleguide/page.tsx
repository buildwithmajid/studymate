import type { Metadata } from "next";
import type { ReactNode } from "react";
import { FileUp, MoreHorizontal, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Checkbox, Field, Input, Textarea } from "@/components/ui/input";
import { CourseSwatch, Kbd, Skeleton, StatusTag, type DocumentStatus } from "@/components/ui/misc";
import { ThemeToggle } from "@/components/ui/theme-toggle";
import { ConversationDemo, PendingDemo, ToastDemo } from "./demos";

export const metadata: Metadata = { title: "Styleguide" };

const colors = [
  { token: "--paper", light: "#F6F4EF", dark: "#141413", use: "Latar halaman" },
  { token: "--surface", light: "#FFFFFF", dark: "#1C1B19", use: "Panel, input, pesan user" },
  { token: "--ink", light: "#1A1A18", dark: "#ECEAE4", use: "Teks utama" },
  { token: "--ink-muted", light: "#6B6960", dark: "#9A978D", use: "Teks sekunder, metadata" },
  { token: "--rule", light: "#E3DFD5", dark: "#2C2A26", use: "Garis pemisah 1px" },
  { token: "--accent", light: "#1F5C4A", dark: "#6FBF9F", use: "Satu-satunya aksen: tombol utama, link, fokus" },
  { token: "--highlight", light: "#FFE98A", dark: "#5C4F14", use: "Sorotan kutipan, seperti stabilo" },
  { token: "--danger", light: "#B3261E", dark: "#F2B8B5", use: "Error dan aksi destruktif" },
];

const typeScale = [
  { size: "40", cls: "font-display text-h1", name: "h1 · serif", sample: "Struktur Diskrit" },
  { size: "28", cls: "font-display text-h2", name: "h2 · serif", sample: "Bab 3 — Graf dan Pohon" },
  { size: "20", cls: "font-display text-h3", name: "h3 · serif", sample: "Ringkasan dokumen" },
  {
    size: "16",
    cls: "text-body max-w-[68ch]",
    name: "body · jawaban AI",
    sample:
      "Lintasan Euler adalah lintasan yang melewati setiap sisi tepat satu kali. Graf terhubung punya lintasan Euler jika jumlah simpul berderajat ganjil adalah nol atau dua.",
  },
  { size: "14", cls: "text-ui", name: "ui · default", sample: "Unggah materi untuk mulai bertanya." },
  { size: "13", cls: "text-small", name: "small", sample: "Ditanya 2 jam lalu oleh kamu" },
  { size: "12", cls: "font-mono text-meta", name: "meta · mono", sample: "IF2120 · Bab3-Graf.pdf · hlm. 14" },
];

const documents: { title: string; pages: number; status: DocumentStatus; note?: string }[] = [
  { title: "Bab3-Graf.pdf", pages: 42, status: "ready" },
  { title: "Bab4-Pohon.pdf", pages: 38, status: "processing" },
  { title: "Latihan-UTS-2025.pdf", pages: 6, status: "queued" },
  { title: "Scan-Catatan.pdf", pages: 12, status: "failed", note: "Hasil scan tanpa teks. OCR belum tersedia." },
];

const courses = [
  { code: "IF2120", name: "Matematika Diskrit", color: "hijau", docs: 4, last: "Ditanya 2 jam lalu" },
  { code: "IF2110", name: "Algoritma dan Struktur Data", color: "biru", docs: 7, last: "Kuis kemarin" },
  { code: "MA1201", name: "Kalkulus IIA", color: "bata", docs: 2, last: "Diunggah 3 hari lalu" },
] as const;

function Section({ n, title, desc, children }: { n: string; title: string; desc: string; children: ReactNode }) {
  return (
    <section
      id={title.toLowerCase().replace(/\s+/g, "-")}
      className="grid gap-x-12 gap-y-6 border-t border-rule py-12 md:grid-cols-[200px_minmax(0,1fr)]"
    >
      <div>
        <p className="font-mono text-meta text-ink-muted">{n}</p>
        <h2 className="mt-1 font-display text-h3 text-ink">{title}</h2>
        <p className="mt-2 text-small text-ink-muted">{desc}</p>
      </div>
      <div className="min-w-0">{children}</div>
    </section>
  );
}

function Caption({ children }: { children: ReactNode }) {
  return <p className="mb-3 font-mono text-meta text-ink-muted">{children}</p>;
}

export default function StyleguidePage() {
  return (
    <>
      <header className="border-b border-rule">
        <div className="mx-auto flex h-14 max-w-[1120px] items-center justify-between px-4 sm:px-8">
          <div className="flex items-baseline gap-3">
            <span className="font-display text-h3 text-ink">StudyMate</span>
            <span className="font-mono text-meta text-ink-muted">styleguide · fase 1</span>
          </div>
          <ThemeToggle />
        </div>
      </header>

      <main className="mx-auto max-w-[1120px] px-4 sm:px-8">
        <div className="py-16">
          <h1 className="font-display text-h1 text-ink">Sistem desain</h1>
          <p className="mt-4 max-w-[60ch] text-body text-ink-muted">
            Buku catatan yang rapi: kertas, tinta, satu aksen hijau, dan stabilo untuk kutipan. Pemisah memakai garis
            tipis, bukan bayangan. Semua komponen StudyMate memakai token di halaman ini.
          </p>
        </div>

        <Section n="01" title="Warna" desc="Satu aksen saja. Warna label mata kuliah hanya muncul sebagai strip 3px.">
          <ul className="divide-y divide-rule border-y border-rule">
            {colors.map((c) => (
              <li key={c.token} className="grid grid-cols-[40px_minmax(0,1fr)] items-center gap-4 py-3 sm:grid-cols-[40px_140px_180px_minmax(0,1fr)]">
                <span aria-hidden className="size-10 rounded-sm border border-rule" style={{ background: `var(${c.token})` }} />
                <code className="font-mono text-small text-ink">{c.token}</code>
                <span className="col-start-2 font-mono text-meta text-ink-muted sm:col-start-auto">
                  {c.light} / {c.dark}
                </span>
                <span className="col-start-2 text-small text-ink-muted sm:col-start-auto">{c.use}</span>
              </li>
            ))}
          </ul>
        </Section>

        <Section n="02" title="Tipografi" desc="Newsreader untuk judul, IBM Plex Sans untuk UI dan isi, IBM Plex Mono untuk metadata.">
          <ul className="flex flex-col gap-6">
            {typeScale.map((t) => (
              <li key={t.size} className="grid gap-2 sm:grid-cols-[120px_minmax(0,1fr)] sm:items-baseline">
                <span className="font-mono text-meta text-ink-muted">
                  {t.size}px · {t.name}
                </span>
                <span className={`${t.cls} text-ink`}>{t.sample}</span>
              </li>
            ))}
          </ul>
        </Section>

        <Section n="03" title="Tombol" desc="Label berupa kata kerja spesifik. Saat proses, tombol menampilkan teks status.">
          <div className="flex flex-col gap-6">
            <div>
              <Caption>varian · md</Caption>
              <div className="flex flex-wrap items-center gap-2">
                <Button variant="primary">
                  <FileUp /> Unggah materi
                </Button>
                <Button>Ganti nama</Button>
                <Button variant="ghost">Batal</Button>
                <Button variant="danger">Hapus mata kuliah</Button>
                <Button variant="primary" disabled>
                  Nonaktif
                </Button>
              </div>
            </div>
            <div>
              <Caption>ukuran · sm dan ikon</Caption>
              <div className="flex flex-wrap items-center gap-2">
                <Button size="sm" variant="primary">
                  <Plus /> Mata kuliah baru
                </Button>
                <Button size="sm">Salin</Button>
                <Button size="icon" variant="ghost" aria-label="Opsi lainnya">
                  <MoreHorizontal />
                </Button>
              </div>
            </div>
            <div>
              <Caption>status proses · klik</Caption>
              <PendingDemo />
            </div>
          </div>
        </Section>

        <Section n="04" title="Formulir" desc="Rata kiri, label di atas, error inline di bawah kontrol.">
          <div className="grid max-w-[560px] gap-5">
            <Field id="sg-name" label="Nama mata kuliah" hint="Contoh: Matematika Diskrit">
              {(a11y) => <Input {...a11y} placeholder="Nama mata kuliah" defaultValue="Matematika Diskrit" />}
            </Field>
            <Field id="sg-email" label="Email" error="Format email belum benar. Contoh: nama@kampus.ac.id">
              {(a11y) => <Input {...a11y} type="email" defaultValue="nama@kampus" />}
            </Field>
            <Field id="sg-note" label="Catatan untuk AI" hint="Opsional. Misalnya fokus ke materi UTS saja.">
              {(a11y) => <Textarea {...a11y} placeholder="Fokuskan ke bab 3 dan 4" />}
            </Field>
            <div className="flex flex-col gap-2">
              <Checkbox label="Pakai Bab3-Graf.pdf di chat" defaultChecked />
              <Checkbox label="Pakai Bab4-Pohon.pdf di chat" />
            </div>
          </div>
        </Section>

        <Section n="05" title="Daftar" desc="Mata kuliah dan dokumen tampil sebagai baris, bukan grid kartu.">
          <div className="flex flex-col gap-10">
            <div>
              <Caption>beranda · mata kuliah</Caption>
              <ul className="divide-y divide-rule border-y border-rule">
                {courses.map((c) => (
                  <li key={c.code}>
                    <a
                      href="#daftar"
                      className="-mx-2 flex items-center gap-3 rounded-sm px-2 py-3 hover:bg-ink/[0.03]"
                    >
                      <CourseSwatch color={c.color} />
                      <span className="w-16 shrink-0 font-mono text-meta text-ink-muted">{c.code}</span>
                      <span className="min-w-0 flex-1 truncate font-display text-h3 text-ink">{c.name}</span>
                      <span className="hidden font-mono text-meta text-ink-muted sm:inline">{c.docs} dok</span>
                      <span className="hidden w-40 text-right text-small text-ink-muted md:inline">{c.last}</span>
                    </a>
                  </li>
                ))}
              </ul>
            </div>
            <div className="max-w-[360px]">
              <Caption>panel kiri · dokumen</Caption>
              <ul className="flex flex-col">
                {documents.map((d) => (
                  <li key={d.title} className="flex flex-col gap-0.5 border-b border-rule py-2.5 last:border-b-0">
                    <div className="flex items-center justify-between gap-3">
                      <span className="truncate text-ui text-ink">{d.title}</span>
                      <StatusTag status={d.status} />
                    </div>
                    <span className="font-mono text-meta text-ink-muted">{d.pages} hlm.</span>
                    {d.note && <span className="text-small text-danger">{d.note}</span>}
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </Section>

        <Section
          n="06"
          title="Jawaban"
          desc="Tanpa bubble dan tanpa avatar robot. Jawaban AI adalah catatan dengan sitasi yang bisa diklik."
        >
          <Caption>arahkan kursor ke angka sitasi · klik untuk membuka sumber</Caption>
          <ConversationDemo />
        </Section>

        <Section n="07" title="Umpan balik" desc="Toast di kiri bawah, 5 detik, berhenti saat disorot. Aksi destruktif selalu bisa diurungkan.">
          <ToastDemo />
        </Section>

        <Section n="08" title="Memuat" desc="Skeleton meniru bentuk konten. Tidak ada spinner besar di tengah layar.">
          <div className="flex max-w-[68ch] flex-col gap-6">
            <div>
              <Caption>status teks saat streaming</Caption>
              <p className="flex items-center gap-2 font-mono text-meta text-ink-muted">
                <span aria-hidden className="size-1.5 rounded-full bg-accent motion-safe:animate-pulse" />
                Mencari di materi…
              </p>
            </div>
            <div>
              <Caption>skeleton jawaban</Caption>
              <div className="flex flex-col gap-2.5 border-l-2 border-rule pl-4">
                <Skeleton className="h-4 w-[92%]" />
                <Skeleton className="h-4 w-[85%]" />
                <Skeleton className="h-4 w-[60%]" />
              </div>
            </div>
          </div>
        </Section>

        <Section n="09" title="Pintasan" desc="Semua aksi utama bisa dicapai lewat keyboard.">
          <dl className="grid max-w-[420px] grid-cols-[auto_minmax(0,1fr)] items-center gap-x-6 gap-y-3 text-ui">
            <dt className="flex gap-1">
              <Kbd>/</Kbd>
            </dt>
            <dd className="text-ink-muted">Fokus ke kolom pertanyaan</dd>
            <dt className="flex gap-1">
              <Kbd>Ctrl</Kbd>
              <Kbd>K</Kbd>
            </dt>
            <dd className="text-ink-muted">Command palette</dd>
            <dt className="flex gap-1">
              <Kbd>1</Kbd>–<Kbd>4</Kbd>
            </dt>
            <dd className="text-ink-muted">Pilih jawaban kuis</dd>
          </dl>
        </Section>
      </main>

      <footer className="border-t border-rule">
        <p className="mx-auto max-w-[1120px] px-4 py-8 font-mono text-meta text-ink-muted sm:px-8">
          StudyMate · token di styles/tokens.css
        </p>
      </footer>
    </>
  );
}
