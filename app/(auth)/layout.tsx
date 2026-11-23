import Link from "next/link";
import { BrandMark } from "@/components/ui/brand-mark";

/** Kolom formulir di kiri, potongan UI asli di kanan (desktop). Tanpa ilustrasi. */
export default function AuthLayout({ children }: LayoutProps<"/">) {
  return (
    <div className="grid min-h-dvh lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
      <div className="flex flex-col px-4 py-6 sm:px-10">
        <Link href="/" className="inline-flex w-fit items-center gap-2.5 text-ink">
          <BrandMark />
          <span className="font-display text-h3 font-semibold tracking-tight">StudyMate</span>
        </Link>
        <main className="flex flex-1 flex-col justify-center py-12">
          <div className="w-full max-w-[380px]">{children}</div>
        </main>
      </div>

      <aside aria-hidden className="hidden border-l border-rule bg-surface lg:flex lg:flex-col lg:justify-center lg:px-14">
        <div className="max-w-[460px]">
          <p className="font-mono text-meta text-ink-muted">IF2120 · Matematika Diskrit</p>
          <p className="mt-6 w-fit rounded-md bg-paper px-3 py-2 text-ui text-ink">
            Kapan sebuah graf punya sirkuit Euler?
          </p>
          <div className="mt-6 border-l-2 border-rule pl-4 text-body text-ink">
            Graf terhubung punya sirkuit Euler jika <strong className="font-semibold">setiap simpulnya berderajat genap</strong>
            <sup className="mx-px font-mono text-meta font-medium text-accent">1</sup>. Kalau tepat dua simpul berderajat
            ganjil, yang ada hanya lintasan Euler
            <sup className="mx-px font-mono text-meta font-medium text-accent">2</sup>.
            <p className="mt-4 border-t border-rule pt-3 font-mono text-meta text-ink-muted">
              <span className="text-accent">1</span> Bab3-Graf.pdf · hlm. 22
              <br />
              <span className="text-accent">2</span> Bab3-Graf.pdf · hlm. 23
            </p>
          </div>
        </div>
      </aside>
    </div>
  );
}
