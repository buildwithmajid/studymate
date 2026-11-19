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

## Fase 3 — Unggah & ingest

- **Hanya PDF untuk sekarang.** PPTX/DOCX ditolak dengan pesan "ekspor dulu ke PDF". Viewer & sitasi halaman butuh PDF; konversi Office → PDF (LibreOffice/Gotenberg) ditunda.
- **Storage lokal** di `.data/uploads/<userId>/<docId>.pdf` lewat antarmuka kecil `lib/storage.ts` (put/get/remove) — tinggal tambah driver S3/R2 untuk produksi. Unggah lewat Route Handler multipart, satu file per request (agar progres per file via XHR), bukan presigned URL dulu.
- **Validasi unggah** di klien (cepat) dan server (sesungguhnya): ekstensi, ukuran ≤ 25 MB, isi diawali `%PDF-`, maks. 100 dokumen per mata kuliah, kepemilikan mata kuliah.
- **Antrean ingest di dalam proses** (`lib/rag/queue.ts`, concurrency 1). Saat server mulai, dokumen `queued`/`processing` yang tertinggal diproses ulang. Untuk serverless (Vercel) ganti dengan Inngest/queue sungguhan; pemanggil cukup `enqueueDocument()`.
- **Ekstraksi** dengan `pdfjs-dist` (legacy build, Node): baris disusun dari koordinat, header/footer dibuang bila muncul di ≥50% halaman (angka dinormalkan), kata terpotong tanda hubung disambung. PDF dengan rata-rata < 40 karakter/halaman ditolak sebagai kemungkinan hasil scan (OCR belum ada). PDF terkunci/rusak diberi pesan spesifik.
- **Chunking**: ~650 token (maks. 800), overlap ~15%, tidak memotong kalimat, menyimpan `page_start`/`page_end`. Token diperkirakan 4 karakter/token.
- **Teks per halaman disimpan** di `document_pages` supaya kutipan sitasi bisa dipetakan ke halaman yang persis (chunk bisa mencakup beberapa halaman).
- **Embedding**: Voyage atau OpenAI lewat `fetch` (tanpa SDK), 1024 dimensi untuk keduanya, batch 64, retry dengan backoff. **Tanpa API key**, dokumen tetap `Siap` dan bisa dicari lewat full-text search; UI menandai "kata kunci". Saat key ditambahkan, dokumen lama di-embed otomatis saat server mulai. Gagal embedding tidak membuat dokumen gagal.
- **Full-text search** memakai kolom `tsvector` yang di-generate dengan konfigurasi `'simple'` (Postgres tidak punya stemmer Bahasa Indonesia bawaan yang andal). Index HNSW (cosine) untuk vektor, GIN untuk tsvector.
- **pgvector di PGlite** lewat paket `@electric-sql/pglite-pgvector`. Migrasi `0001` diawali `CREATE EXTENSION IF NOT EXISTS vector` (ditambahkan manual; drizzle-kit tidak membuatnya).
- **Hapus dokumen = hapus lunak** (`deleted_at`) + toast "Urungkan". Pembersihan file & chunk permanen belum ada.
- `@types/node` dinaikkan ke v24 (sesuai Node di mesin ini; dibutuhkan Vitest 5).
- **Tes**: `npm test` (Vitest) — ekstraksi, header/footer, tanda hubung, PDF scan, bukan-PDF, chunking. Fixture dibuat ulang dengan `node scripts/make-fixtures.mjs`.

## Fase 4 — Chat RAG, sitasi, viewer

- **LLM: GPT-6 Luna lewat OpenRouter** (pilihan pemilik proyek), memakai SDK `openai` dengan `baseURL` OpenRouter. Model bisa diganti lewat `CHAT_MODEL` (ID model OpenRouter mana pun). Ini menggantikan rencana awal di PROMPT.md (Claude via Vercel AI SDK).
- **Sitasi berbasis penanda, kutipan dipilih kode.** Model menulis `[S1]`, `[S2]` setelah klaim; `lib/rag/cite.ts` mengubahnya menjadi `[n](#cite-n)` saat streaming (aman walau penanda terpotong antar-chunk stream), membuang nomor sumber yang tidak ada, lalu memilih **kalimat asli dari chunk** yang paling cocok dengan klaim sebagai kutipan, dan memetakannya ke halaman persis lewat `document_pages`. Model tidak pernah menulis kutipan sendiri, jadi kutipan yang tampil selalu teks materi.
- **Tidak ditemukan**: kalau retrieval kosong, model tidak dipanggil sama sekali. Jawaban tanpa sitasi ditandai `noAnswer` dan menampilkan tombol "Jawab dari pengetahuan umum"; jawaban itu disimpan dengan `general = true` dan diberi label "Di luar materi".
- **Retrieval hybrid** (`lib/rag/retrieve.ts`): full-text (`to_tsquery` OR atas kata kunci tanpa stopword Indonesia, `ts_rank_cd`) + vektor (pgvector cosine, kalau ada embedding) → Reciprocal Rank Fusion (k=60) → top 8. Fungsi murni terhadap `db` sehingga dipakai juga oleh eval.
- **Pertanyaan lanjutan** ditulis ulang jadi pertanyaan mandiri (`UTILITY_MODEL`) sebelum pencarian; gagal → pakai pertanyaan asli.
- **Streaming** lewat Route Handler yang mengirim NDJSON (`meta`/`status`/`text`/`cite`/`done`/`error`), dibaca klien dengan `fetch` + `TextDecoderStream`. Bisa dihentikan (AbortController diteruskan ke request model).
- **Viewer PDF**: `react-pdf` 11 (pdf.js yang sama dengan ingest), satu halaman, dimuat tanpa SSR. Sorotan kutipan di text layer: potongan teks yang utuh ada di kutipan atau ≥70% katanya ada di kutipan. Desktop lebar: kolom ketiga; layar lebih kecil: drawer.
- **Markdown jawaban** dirender `react-markdown` (tanpa HTML mentah, gambar dimatikan, judul diturunkan jadi paragraf tebal).
- **Batas**: 15 pertanyaan/menit per user (in-memory, per proses).
- **Eval** (`npm run eval`): 28 pertanyaan di `eval/questions.jsonl` terhadap `test/fixtures/graf-50hlm.pdf` di Postgres in-memory. Fixture ini sintetis dan kecil (16 chunk), jadi angka tinggi di sini belum berarti bagus di materi asli — tambahkan PDF kuliah sungguhan + pertanyaannya untuk evaluasi yang berarti.
- **Pengujian tanpa API key**: `OPENROUTER_BASE_URL` bisa diarahkan ke server tiruan yang kompatibel OpenAI. Alur chat (streaming, sitasi, viewer, jawaban umum, riwayat) diuji dengan cara ini; **belum diuji dengan GPT-6 Luna sungguhan.**

## Fase 5 — Ringkasan & kuis

- **Ringkasan per dokumen** (`POST /api/documents/[id]/summary`, streaming NDJSON) dari teks per halaman (`document_pages`), disimpan di tabel `summaries` dan hanya dibuat ulang lewat tombol "Buat ulang". Rujukan halaman ditulis model sebagai `[hlm. N]` dan diubah `PageMarkerStream` (`lib/rag/pages.ts`) menjadi tautan yang membuka viewer; nomor halaman di luar dokumen dibuang. Dokumen > 300 ribu karakter diringkas per bagian lalu digabung.
- **Ringkasan per rentang halaman** (yang disebut di PROMPT) belum dibuat; cakupannya per dokumen dulu.
- **Kuis** (`POST /api/quizzes`): sumber diambil merata dari dokumen yang dipilih (bukan hanya awal dokumen), model diminta structured output (`response_format: json_schema`, strict), lalu **setiap soal divalidasi Zod + aturan tambahan** (`lib/quiz/validate.ts`): pilihan ganda tepat 4 opsi unik dan indeks 0–3, isian ≤ 12 kata, nomor sumber ada, jenis sesuai, tanpa duplikat. Soal yang gagal dibuang; kalau kurang, satu kali coba ulang dengan daftar masalahnya; kalau valid < separuh jumlah diminta, gagal dengan pesan jelas. Hanya soal tervalidasi yang disimpan.
- **Sitasi pembahasan** dibuat kode (kalimat asli sumber + halaman persis), bukan model, sehingga setiap pembahasan pasti punya sitasi yang benar.
- **Kunci jawaban tidak dikirim ke browser** sampai jawaban dinilai. Penilaian di server (`submitAttempt`). Isian singkat dinilai tanpa LLM (`lib/quiz/grade.ts`): cocok persis/angka sama/semua kata kunci ada → benar; selain itu "nilai sendiri" (mahasiswa membandingkan dengan kunci). Sengaja tidak pernah langsung menyalahkan jawaban isian.
- **Dialog** memakai `<dialog>` bawaan. Penting: Next 16 dengan Cache Components menyembunyikan halaman lama lewat `<Activity>` (tidak di-unmount); dialog modal yang tertinggal terbuka di halaman tersembunyi membuat halaman baru tidak bisa difokus. Dialog ditutup sebelum navigasi dan di cleanup `useLayoutEffect`. Lihat `node_modules/next/dist/docs/01-app/02-guides/preserving-ui-state.md`.
- **Flashcard + spaced repetition** belum dikerjakan.
- Diuji end-to-end dengan server tiruan (termasuk soal sengaja tidak valid yang harus dibuang); **belum diuji dengan GPT-6 Luna sungguhan** — terutama dukungan `response_format: json_schema` di OpenRouter untuk model itu.


## Fase 6 — Poles

- **Halaman `/app/settings`**: profil (ubah nama), statistik data, dan hapus akun permanen. Hapus akun dikonfirmasi dengan mengetik nama persis — `DELETE FROM user WHERE id = ...` menghapus semua data lewat `ON DELETE CASCADE`. File di storage lokal belum dihapus (TODO saat pindah S3/R2).
- **Link navigasi ke Settings** ditambahkan: nama user di header sekarang bisa diklik ke `/app/settings`, dan command palette punya item "Pengaturan".
- **README** diperluas: diagram arsitektur Mermaid (alur data + pipeline RAG), tabel variabel lingkungan lengkap, struktur folder lebih detail, bagian keputusan teknis.
- **Google OAuth sudah siap** sejak Fase 2 — `lib/auth.ts` membaca `GOOGLE_CLIENT_ID` + `GOOGLE_CLIENT_SECRET`, form login/register menampilkan tombol Google kalau keduanya diisi. Belum diuji karena butuh Google Cloud Console.
