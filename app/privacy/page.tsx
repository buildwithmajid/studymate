import { ArrowLeft } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { BrandMark } from "@/components/ui/brand-mark";

export const metadata: Metadata = {
  title: "Kebijakan Privasi",
  description: "Bagaimana StudyMate menjaga privasi akun dan materi kuliahmu.",
};

export default function PrivacyPage() {
  return (
    <div className="min-h-dvh bg-paper">
      <header className="border-b border-rule bg-surface">
        <div className="mx-auto flex h-14 max-w-[760px] items-center justify-between px-4 sm:px-8">
          <Link href="/" className="inline-flex items-center gap-2.5 text-ink">
            <BrandMark />
            <span className="text-h3 font-semibold tracking-tight">StudyMate</span>
          </Link>
          <Link href="/" className="inline-flex items-center gap-1.5 text-small text-ink-muted hover:text-ink">
            <ArrowLeft className="size-3.5" strokeWidth={1.5} /> Kembali
          </Link>
        </div>
      </header>

      <main className="mx-auto max-w-[760px] px-4 py-12 sm:px-8 sm:py-16">
        <p className="font-mono text-meta font-medium text-accent">Privasi data</p>
        <h1 className="mt-2 font-display text-h1 font-semibold tracking-tight text-ink">Kebijakan Privasi</h1>
        <p className="mt-3 text-body text-ink-muted">
          Ringkasan singkat dan jujur tentang data apa yang kami simpan dan bagaimana kami melindunginya.
        </p>

        <div className="mt-8 space-y-8 border-t border-rule pt-8 text-body text-ink">
          <section>
            <h2 className="text-h3 font-semibold text-ink">1. Data yang kami simpan</h2>
            <p className="mt-2 text-ink-muted">
              Kami hanya menyimpan data yang diperlukan agar aplikasimu berjalan: nama, email akun, daftar mata kuliah,
              file materi yang kamu unggah (PDF/PPTX/DOCX), potongan teks terindeks, riwayat percakapan, ringkasan,
              kuis, dan flashcard.
            </p>
          </section>

          <section>
            <h2 className="text-h3 font-semibold text-ink">2. Isolasi & kerahasiaan materi</h2>
            <p className="mt-2 text-ink-muted">
              Setiap materi bersifat privat untuk akunmu sendiri. Seluruh query database difilter berdasarkan identitas
              akun aktif sehingga pengguna lain tidak bisa melihat, mencari, atau mengunduh materimu.
            </p>
          </section>

          <section>
            <h2 className="text-h3 font-semibold text-ink">3. Pemrosesan AI</h2>
            <p className="mt-2 text-ink-muted">
              Saat kamu bertanya, membuat ringkasan, atau membuat kuis, potongan teks yang relevan dikirim ke penyedia
              model AI (OpenRouter) hanya untuk menghasilkan jawaban. Kami tidak mencatat isi dokumen ke log server.
            </p>
          </section>

          <section>
            <h2 className="text-h3 font-semibold text-ink">4. Hak menghapus akun</h2>
            <p className="mt-2 text-ink-muted">
              Kamu bisa menghapus akun beserta seluruh mata kuliah, dokumen, percakapan, kuis, dan flashcard kapan saja
              melalui halaman{" "}
              <Link href="/app/settings" className="text-accent underline underline-offset-2">
                Pengaturan
              </Link>
              .
            </p>
          </section>
        </div>
      </main>
    </div>
  );
}
