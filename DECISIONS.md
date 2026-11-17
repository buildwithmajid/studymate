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
