# StudyMate

Ruang belajar untuk mahasiswa: unggah materi kuliah, tanya apa saja, dan dapat jawaban lengkap dengan nomor halaman sumbernya.

> Status: **Fase 1 — fondasi & sistem desain.** Spesifikasi lengkap ada di [PROMPT.md](PROMPT.md), keputusan teknis di [DECISIONS.md](DECISIONS.md).

## Menjalankan lokal

```bash
npm install
npm run dev
```

Buka http://localhost:3000/styleguide untuk melihat sistem desain.

| Perintah | Fungsi |
|---|---|
| `npm run dev` | Server pengembangan |
| `npm run build` | Build produksi |
| `npm run typecheck` | Cek TypeScript |
| `npm run lint` | ESLint |

## Struktur

```
app/
  layout.tsx          font, skrip tema, Toaster
  globals.css         tema Tailwind yang dikunci ke token
  styleguide/         halaman sistem desain + demo
components/
  ui/                 Button, Input/Field/Checkbox, StatusTag, Kbd, Skeleton, Toast, ThemeToggle
  workspace/          CitationMark, SourceList
lib/cn.ts             helper className
styles/tokens.css     token warna terang/gelap
```
