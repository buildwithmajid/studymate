# StudyMate

Ruang belajar untuk mahasiswa: unggah materi kuliah, tanya apa saja, dan dapat jawaban lengkap dengan nomor halaman sumbernya.

> Status: **Fase 5 — ringkasan & kuis.** Spesifikasi lengkap ada di [PROMPT.md](PROMPT.md), keputusan teknis di [DECISIONS.md](DECISIONS.md).

## Menjalankan lokal

```bash
npm install
cp .env.example .env.local   # lalu isi BETTER_AUTH_SECRET
npm run dev
```

Tanpa `DATABASE_URL`, aplikasi memakai PGlite (Postgres embedded di `.data/pglite`) dan menjalankan migrasi otomatis. Buka http://localhost:3000/register untuk membuat akun, atau http://localhost:3000/styleguide untuk sistem desain.

| Perintah | Fungsi |
|---|---|
| `npm run dev` | Server pengembangan |
| `npm run build` | Build produksi |
| `npm run typecheck` | Cek TypeScript |
| `npm run lint` | ESLint |
| `npm test` | Tes unit (ekstraksi PDF, chunking, sitasi, validasi & penilaian kuis) |
| `npm run eval` | Evaluasi retrieval (recall@k, MRR) |
| `npm run db:generate` | Buat migrasi dari `lib/db/schema.ts` |
| `npm run db:migrate` | Jalankan migrasi (Postgres; matikan dev server dulu kalau PGlite) |

## Evaluasi retrieval

`npm run eval` — 28 pertanyaan terhadap PDF uji 50 halaman (`eval/questions.jsonl`), Postgres in-memory.

| mode | recall@1 | recall@3 | recall@6 | MRR |
|---|---|---|---|---|
| full-text saja (tanpa embedding) | 0.86 | 0.89 | 1.00 | 0.89 |

PDF uji ini sintetis dan kecil (16 chunk), jadi angka ini baru bukti pipeline bekerja, belum ukuran kualitas di materi kuliah sungguhan.

## Struktur

```
app/
  (auth)/             login, register, server action auth
  app/                beranda mata kuliah, workspace /app/c/[courseId]
  api/auth/           handler Better Auth
  styleguide/         sistem desain + demo
components/ui/        primitif UI
components/workspace/ CitationMark, SourceList
lib/
  auth.ts             konfigurasi Better Auth
  dal.ts              Data Access Layer (semua query difilter userId)
  quiz/               generate (structured output), validate (Zod), grade (isian)
  db/                 skema Drizzle + koneksi (Postgres atau PGlite)
  ai/llm.ts           klien OpenRouter (GPT-6 Luna) + prompt
  rag/                extract (pdfjs), chunk, embed, ingest, queue, retrieve (hybrid + RRF), cite
  storage.ts          penyimpanan file (lokal, siap diganti S3/R2)
drizzle/              migrasi SQL
eval/                 pertanyaan + evaluasi retrieval
scripts/              make-fixtures.mjs (PDF uji)
test/fixtures/        PDF uji 50 halaman, hasil scan, bukan-PDF
proxy.ts              pengalihan cepat berdasarkan cookie sesi
styles/tokens.css     token warna terang/gelap
```
