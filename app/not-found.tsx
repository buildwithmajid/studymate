import Link from "next/link";

export default function NotFound() {
  return (
    <main className="mx-auto flex min-h-[60dvh] max-w-[1120px] flex-col justify-center px-4 sm:px-8">
      <p className="font-mono text-meta text-ink-muted">404</p>
      <h1 className="mt-2 font-display text-h2 text-ink">Halaman ini tidak ada.</h1>
      <p className="mt-2 max-w-[48ch] text-ui text-ink-muted">
        Mungkin tautannya salah, atau halaman ini milik akun lain.
      </p>
      <Link
        href="/app"
        className="mt-6 w-fit text-ui font-medium text-accent underline decoration-accent/40 underline-offset-4 hover:decoration-accent"
      >
        Kembali ke mata kuliah
      </Link>
    </main>
  );
}
