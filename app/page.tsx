import Link from "next/link";

// Placeholder sampai landing page dibuat di Fase 6.
export default function Home() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-[1120px] flex-col justify-center px-4 sm:px-8">
      <p className="font-mono text-meta text-ink-muted">sedang dibangun · fase 1</p>
      <h1 className="mt-3 max-w-[18ch] font-display text-h1 text-ink">
        Tanya ke slide dosenmu. Dapat jawaban plus nomor halamannya.
      </h1>
      <Link
        href="/styleguide"
        className="mt-8 w-fit text-ui font-medium text-accent underline decoration-accent/40 underline-offset-4 hover:decoration-accent"
      >
        Lihat sistem desain
      </Link>
    </main>
  );
}
