import { ArrowLeft } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { BrandMark } from "@/components/ui/brand-mark";

export const metadata: Metadata = {
  title: "Ketentuan Layanan",
  description: "Aturan penggunaan StudyMate sebagai alat bantu belajar mahasiswa.",
};

export default function TermsPage() {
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
        <p className="font-mono text-meta font-medium text-accent">Penggunaan</p>
        <h1 className="mt-2 font-display text-h1 font-semibold tracking-tight text-ink">Ketentuan Layanan</h1>
        <p className="mt-3 text-body text-ink-muted">
          Dengan menggunakan StudyMate, kamu menyetujui aturan dasar berikut agar layanan tetap aman dan bermanfaat.
        </p>

        <div className="mt-8 space-y-8 border-t border-rule pt-8 text-body text-ink">
          <section>
            <h2 className="text-h3 font-semibold text-ink">1. Penggunaan yang wajar</h2>
            <p className="mt-2 text-ink-muted">
              StudyMate dirancang sebagai alat bantu belajar pribadi dari materi kuliah yang kamu miliki aksesnya secara
              sah. Kamu bertanggung jawab atas file yang kamu unggah.
            </p>
          </section>

          <section>
            <h2 className="text-h3 font-semibold text-ink">2. Verifikasi jawaban AI</h2>
            <p className="mt-2 text-ink-muted">
              Meskipun setiap jawaban dilengkapi sitasi ke halaman sumbernya, model AI tetap bisa keliru merangkum.
              Selalu klik nomor sitasi untuk memeriksa teks asli di slide atau modul dosenmu.
            </p>
          </section>

          <section>
            <h2 className="text-h3 font-semibold text-ink">3. Batasan teknis</h2>
            <p className="mt-2 text-ink-muted">
              Untuk menjaga kestabilan layanan, terdapat batas ukuran unggahan (maksimal 25 MB per file) serta pembatasan
              frekuensi permintaan tanya jawab dan pembuatan kuis.
            </p>
          </section>
        </div>
      </main>
    </div>
  );
}
