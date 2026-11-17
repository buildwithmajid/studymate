# Keputusan teknis

Catatan singkat keputusan yang menyimpang dari / memperjelas `PROMPT.md`.

## Fase 1 — Fondasi

- **Next.js 16.4 + React 19.3, Tailwind 4.3.** Versi terbaru dari `create-next-app`. `cacheComponents` dan `partialPrefetching` aktif (bawaan template). Baca `node_modules/next/dist/docs/` sebelum memakai API Next — versi ini punya perubahan besar.
- **npm, bukan pnpm.** pnpm tidak terpasang di mesin ini. Semua perintah `pnpm x` di PROMPT.md = `npm run x`.
- **Tema Tailwind dikunci.** Di `app/globals.css`, palet, skala teks, radius, dan bayangan bawaan Tailwind di-reset (`--color-*: initial`, dst.). Kelas seperti `text-gray-500`, `text-lg`, `rounded-2xl`, `shadow-lg` tidak akan berfungsi — ini disengaja supaya tidak ada nilai di luar sistem desain.
  - Teks: `text-meta` 12, `text-small` 13, `text-ui` 14, `text-body` 16, `text-h3` 20, `text-h2` 28, `text-h1` 40.
  - Radius: `rounded-sm` 4px, `rounded-md` 6px, `rounded-full`.
  - Bayangan: hanya `shadow-float` (menu, dialog, toast).
- **Font:** Newsreader (judul, serif), IBM Plex Sans (UI/isi), IBM Plex Mono (metadata). Di-self-host lewat `next/font/google`.
- **Tema terang/gelap:** default mengikuti sistem; pilihan manual disimpan di `localStorage` dan dipasang sebagai `data-theme` di `<html>` oleh inline script sebelum paint pertama (pola dari docs Next "preventing flash before hydration").
- **Belum pakai shadcn/ui.** Primitif sederhana (Button, Input, Field, Checkbox, Toast, dll.) ditulis tangan di `components/ui/`. shadcn/Radix baru ditambahkan saat butuh komponen yang aksesibilitasnya rumit (Dialog, Popover, Command palette), dan harus di-restyle ke token.
- **`cn()` memakai `extendTailwindMerge`** agar `text-body` (ukuran) dan `text-ink` (warna) tidak dianggap bentrok.
- **Toast buatan sendiri** (tanpa library) karena butuh pola "Urungkan" dan gaya yang spesifik; maksimal 3 sekaligus, 5 detik, berhenti saat disorot/fokus.

## Fase 2 — Auth & mata kuliah

- **Better Auth, bukan Auth.js.** Auth.js v5 masih beta, dan proyeknya kini dikelola tim Better Auth. Better Auth punya email+password bawaan (Auth.js Credentials tidak mendukung sesi database), Drizzle adapter, dan Google OAuth. Login/daftar lewat Server Action yang memanggil `auth.api.*`; plugin `nextCookies()` memasang cookie-nya.
- **Database dev = PGlite** (Postgres versi WASM, embedded) di `.data/pglite` saat `DATABASE_URL` kosong. Tanpa install/password apa pun, dan nanti mendukung pgvector. Isi `DATABASE_URL` untuk pindah ke Postgres sungguhan (Supabase/Neon) — kode query sama persis.
  - Migrasi PGlite dijalankan otomatis di `instrumentation-node.ts` saat server mulai. Untuk Postgres: `npm run db:migrate`.
  - **PGlite tidak boleh dibuka dua proses sekaligus.** Matikan `npm run dev` sebelum `npm run build`, `db:migrate`, atau `db:studio` dalam mode PGlite.
  - Koneksi dibuat malas lewat Proxy dan disimpan di `globalThis`, jadi `next build` tidak membuka database dan HMR tidak membuat koneksi ganda.
- **Drizzle ORM** dengan migrasi SQL di `drizzle/` (`npm run db:generate` setelah mengubah `lib/db/schema.ts`).
- **Isolasi data:** semua akses lewat `lib/dal.ts`; setiap query difilter `userId` dari sesi. `proxy.ts` (pengganti `middleware` di Next 16) hanya pengalihan cepat berdasarkan ada/tidaknya cookie — bukan pengaman data.
- **Cache Components:** bagian yang membaca sesi dibungkus `<Suspense>` (wajib di Next 16). Akibatnya halaman `notFound()` di dalam stream tetap berstatus HTTP 200, tapi isinya halaman 404 dan tidak ada data yang bocor.
- **Mutasi** memakai Server Action + `refresh()` dari `next/cache`; arsip/pulihkan memakai `useOptimistic` dan toast "Urungkan". Hapus permanen belum ada (cukup arsip).
- Akun uji lokal disimpan di `.data/test-accounts.txt` (tidak di-commit).
