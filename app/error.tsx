"use client";

import Link from "next/link";
import { useEffect } from "react";

/** Batas error global: pesan manusiawi + coba lagi, tanpa detail teknis ke pengguna. */
export default function GlobalError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <main className="mx-auto flex min-h-[60dvh] max-w-[1120px] flex-col justify-center px-4 sm:px-8">
      <p className="font-mono text-meta text-ink-muted">Terjadi kesalahan{error.digest ? ` · ${error.digest}` : ""}</p>
      <h1 className="mt-2 font-display text-h2 text-ink">Halaman ini gagal dimuat.</h1>
      <p className="mt-2 max-w-[48ch] text-ui text-ink-muted">
        Biasanya ini sementara. Coba muat ulang; kalau masih gagal, kembali ke daftar mata kuliah.
      </p>
      <div className="mt-6 flex gap-3">
        <button
          type="button"
          onClick={reset}
          className="inline-flex h-9 items-center rounded-sm bg-accent px-3.5 text-ui font-medium text-on-accent hover:bg-accent-hover"
        >
          Coba lagi
        </button>
        <Link href="/app" className="inline-flex h-9 items-center rounded-sm border border-rule bg-surface px-3.5 text-ui font-medium text-ink hover:border-ink-muted">
          Ke mata kuliah
        </Link>
      </div>
    </main>
  );
}
