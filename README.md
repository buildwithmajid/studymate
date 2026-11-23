# StudyMate

Ruang belajar untuk mahasiswa: unggah materi kuliah, tanya apa saja, dan dapat jawaban lengkap dengan nomor halaman sumbernya. Plus ringkasan dan kuis dari materimu sendiri.

> Status: **Siap deploy produksi.** Mendukung PDF (termasuk OCR lokal), PPTX, DOCX, RAG bersitasi, ringkasan per rentang halaman + ekspor `.md`, kuis tervalidasi Zod, dan Flashcard Spaced Repetition (SM-2). Spesifikasi di [PROMPT.md](PROMPT.md), keputusan teknis di [DECISIONS.md](DECISIONS.md).

## Arsitektur

```mermaid
flowchart TD
    subgraph Browser
        UI["React 19 · Next.js 16 App Router"]
        PDF["react-pdf viewer"]
    end

    subgraph Server["Next.js Server"]
        SC["Server Components"]
        SA["Server Actions"]
        RH["Route Handlers"]
        DAL["DAL · lib/dal.ts"]
        RAG["Pipeline RAG"]
    end

    subgraph Storage
        PG["PostgreSQL / PGlite + pgvector"]
        FS["File storage · lokal / S3"]
    end

    subgraph External
        LLM["OpenRouter · GPT-6 Luna"]
        EMB["Voyage / OpenAI Embedding"]
    end

    UI -->|"fetch + NDJSON stream"| RH
    UI -->|"Server Action"| SA
    SC -->|data| DAL
    SA --> DAL
    RH --> DAL
    DAL -->|"filtered by userId"| PG
    RH --> RAG
    RAG -->|"extract · chunk · embed"| PG
    RAG -->|"hybrid search + RRF"| PG
    RAG -->|streaming| LLM
    RAG -->|batch embed| EMB
    RH -->|file read| FS
    SA -->|file write| FS
    UI -->|"klik sitasi"| PDF
    PDF -->|"GET /api/documents/[id]/file"| FS
```

## Pipeline RAG

```mermaid
flowchart LR
    A["Upload PDF"] --> B["Ekstraksi teks\n(pdfjs-dist)\nper halaman"]
    B --> C["Chunking\n~650 token\noverlap 15%"]
    C --> D["Embedding\n(opsional)\n1024 dim"]
    D --> E["Simpan ke\nPostgres + pgvector"]

    F["Pertanyaan user"] --> G["Rewrite query\n(LLM)"]
    G --> H["Hybrid search\nfull-text + vector"]
    H --> I["RRF\ntop 8 chunks"]
    I --> J["LLM streaming\n+ sitasi"]
    J --> K["Jawaban +\nkutipan asli +\nhalaman persis"]
```

## Menjalankan lokal

```bash
npm install
cp .env.example .env.local   # lalu isi BETTER_AUTH_SECRET
npm run dev
```

Tanpa `DATABASE_URL`, aplikasi memakai PGlite (Postgres embedded di `.data/pglite`) dan menjalankan migrasi otomatis. Buka http://localhost:3000/register untuk membuat akun, atau http://localhost:3000/styleguide untuk sistem desain.

### Variabel lingkungan

| Variabel | Wajib | Keterangan |
|---|---|---|
| `BETTER_AUTH_SECRET` | ✅ | Rahasia sesi. Buat: `node -e "console.log(require('crypto').randomBytes(32).toString('base64url'))"` |
| `BETTER_AUTH_URL` | | URL publik (default `http://localhost:3000`) |
| `DATABASE_URL` | | Kosong = PGlite. Isi = Postgres (Supabase/Neon) |
| `GOOGLE_CLIENT_ID` | | OAuth Google. Tombol Google muncul kalau diisi |
| `GOOGLE_CLIENT_SECRET` | | OAuth Google |
| `OPENROUTER_API_KEY` | | Wajib untuk tanya jawab, ringkasan, kuis |
| `CHAT_MODEL` | | Model OpenRouter (default `openai/gpt-6-luna`) |
| `UTILITY_MODEL` | | Model untuk rewrite query (default = `CHAT_MODEL`) |
| `EMBEDDING_PROVIDER` | | `voyage` atau `openai` |
| `VOYAGE_API_KEY` | | Kalau provider = voyage |
| `OPENAI_API_KEY` | | Kalau provider = openai |
| `EMBEDDING_MODEL` | | Nama model (default masing-masing provider) |
| `S3_BUCKET` | | Opsional (produksi): nama bucket S3 / Cloudflare R2. Kosong = lokal `.data/uploads` |
| `S3_ENDPOINT` | | Opsional: endpoint S3-compatible (wajib untuk Cloudflare R2 / Supabase Storage) |
| `S3_REGION` | | Opsional: region S3 (default `auto`) |
| `S3_ACCESS_KEY_ID` | | Opsional: access key S3 / R2 |
| `S3_SECRET_ACCESS_KEY` | | Opsional: secret key S3 / R2 |

### Perintah

| Perintah | Fungsi |
|---|---|
| `npm run dev` | Server pengembangan |
| `npm run build` | Build produksi |
| `npm run typecheck` | Cek TypeScript |
| `npm run lint` | ESLint |
| `npm test` | Tes unit (ekstraksi PDF, chunking, sitasi, validasi & penilaian kuis) |
| `npm run eval` | Evaluasi retrieval (recall@k, MRR) |
| `npm run test:e2e` | Tes end-to-end (Playwright) |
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
    settings/         profil, hapus akun
    c/[courseId]/
      quiz/[quizId]/  quiz player (1 soal/layar, keyboard nav, hasil + pembahasan)
  api/
    auth/             handler Better Auth
    chat/             streaming RAG (NDJSON)
    courses/          upload dokumen
    documents/        file download, ringkasan streaming
    quizzes/          generate kuis (structured output + validasi Zod)
  styleguide/         sistem desain + demo
components/
  ui/                 Button, Input, Field, Toast, ThemeToggle, Segmented, Kbd, Skeleton
  workspace/          CitationMark, SourceList, PdfViewer
lib/
  auth.ts             konfigurasi Better Auth (email+password, Google OAuth)
  dal.ts              Data Access Layer (semua query difilter userId)
  quiz/               generate (structured output), validate (Zod), grade (isian)
  db/                 skema Drizzle + koneksi (Postgres atau PGlite)
  ai/llm.ts           klien OpenRouter (GPT-6 Luna) + prompt
  rag/                extract (pdfjs), chunk, embed, ingest, queue, retrieve (hybrid + RRF), cite
  storage.ts          penyimpanan file (lokal, siap diganti S3/R2)
drizzle/              migrasi SQL (5 migrasi)
eval/                 pertanyaan + evaluasi retrieval
e2e/                  tes Playwright (alur lengkap + isolasi data)
scripts/              make-fixtures.mjs (PDF uji)
test/fixtures/        PDF uji 50 halaman, hasil scan, bukan-PDF
proxy.ts              pengalihan cepat berdasarkan cookie sesi
styles/tokens.css     token warna terang/gelap
```

## Keputusan teknis

Lihat [DECISIONS.md](DECISIONS.md) untuk daftar lengkap keputusan yang menyimpang dari spesifikasi awal, termasuk:

- Better Auth (bukan Auth.js v5) untuk dukungan email+password yang lebih baik
- PGlite sebagai database development tanpa install
- GPT-6 Luna via OpenRouter (bukan Claude via Vercel AI SDK)
- Sitasi berbasis penanda kode (bukan kutipan dari model)
- Storage lokal (siap diganti S3/R2)
- Antrean ingest in-process (siap diganti Inngest)
