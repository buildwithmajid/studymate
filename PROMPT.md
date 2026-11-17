# PROMPT — Bangun "StudyMate"

> Salin seluruh isi file ini ke AI coding agent (Claude Code, Cursor, dll.).
> Kerjakan **per fase** (lihat bagian 12). Jangan loncat ke fase berikutnya sebelum kriteria fase sekarang lolos.

---

## 0. Peran kamu

Kamu adalah senior full-stack engineer + product designer. Kamu menulis kode produksi yang rapi, bertipe ketat, dan bisa di-deploy. Kamu punya selera desain yang kuat dan **menolak estetika "AI template"** (lihat bagian 8). Kalau ada keputusan yang ambigu, pilih opsi paling sederhana yang tetap benar, tulis alasannya singkat di `DECISIONS.md`, lalu lanjut — jangan berhenti untuk bertanya kecuali benar-benar terblokir.

---

## 1. Produk

**StudyMate** adalah ruang belajar untuk mahasiswa Indonesia. Mahasiswa mengunggah materi kuliah (PDF, PPTX, DOCX), lalu bisa:

1. **Bertanya** ke materinya dan mendapat jawaban yang **selalu menyertakan sitasi** (file + halaman + kutipan). Klik sitasi → dokumen terbuka di halaman itu dengan kutipan disorot.
2. **Meringkas** satu dokumen atau satu bab.
3. **Membuat kuis** (pilihan ganda & isian singkat) dari materi, mengerjakannya, dan melihat pembahasan.
4. **Membuat flashcard** dan mengulangnya dengan spaced repetition sederhana.

**Prinsip produk:**
- Jawaban AI **tidak boleh mengarang**. Kalau jawabannya tidak ada di materi, katakan "Tidak ditemukan di materi kamu" dan tawarkan jawaban umum yang diberi label jelas *"Di luar materi"*.
- Materi milik user = privat. Tidak ada data yang bocor antar user.
- Bahasa UI: **Bahasa Indonesia** yang santai tapi sopan (pakai "kamu"), tanpa emoji di UI.

**Pengguna utama:** mahasiswa S1, sering belajar di laptop malam hari menjelang UTS/UAS, kadang di HP saat di kampus.

---

## 2. Lingkup MVP (wajib) vs. Nanti

**MVP — harus ada:**
- Auth (email + password, dan Google OAuth).
- "Mata kuliah" (course) sebagai folder: buat, rename, arsipkan, beri warna label.
- Upload dokumen ke course (PDF wajib; PPTX/DOCX dikonversi ke PDF atau diekstrak teksnya).
- Pipeline ingest: ekstraksi teks per halaman → chunking → embedding → simpan ke pgvector. Status terlihat di UI (`Mengantre → Memproses → Siap` / `Gagal` + alasan).
- Chat per course dengan RAG, streaming, sitasi yang bisa diklik.
- Viewer PDF di samping chat, lompat ke halaman + highlight kutipan.
- Ringkasan dokumen (disimpan, tidak dibuat ulang tiap dibuka).
- Generator kuis + halaman mengerjakan kuis + skor + pembahasan per soal (dengan sitasi).
- Riwayat chat per course.

**Nanti (jangan dikerjakan sekarang, tapi jangan bikin arsitektur yang menghalangi):**
- Flashcard + spaced repetition (Fase 5).
- Berbagi course ke teman (read-only link).
- Paket premium + pembayaran.
- Mode suara.

---

## 3. Tech stack (pakai ini, jangan ganti tanpa alasan kuat)

| Lapisan | Pilihan |
|---|---|
| Framework | **Next.js** (versi stabil terbaru, App Router, Server Actions, Route Handlers) + **TypeScript strict** |
| Styling | **Tailwind CSS** + komponen **shadcn/ui** yang **di-restyle total** sesuai bagian 8 (jangan pakai tampilan default-nya) |
| DB | **PostgreSQL** (Supabase atau Neon) + ekstensi **pgvector** |
| ORM | **Drizzle ORM** (lebih mudah untuk tipe `vector`) + drizzle-kit migrations |
| Auth | **Auth.js (NextAuth v5)** dengan Drizzle adapter |
| Storage file | **Supabase Storage** atau **Cloudflare R2** (S3-compatible), upload via presigned URL |
| LLM | **Anthropic Claude** via **Vercel AI SDK** (`ai` + `@ai-sdk/anthropic`). Chat & kuis: `claude-sonnet-5-5`. Tugas murah (judul chat, rewrite query): `claude-haiku-5-5`. Model ID wajib lewat env var. |
| Embedding | Provider embedding terpisah (mis. Voyage AI atau OpenAI `text-embedding-3-small`). Nama model & dimensi lewat env var; dimensi kolom vector mengikuti. |
| Ekstraksi PDF | `pdfjs-dist` (teks per halaman + koordinat untuk highlight) |
| Viewer PDF | `react-pdf` |
| Background job | **Inngest** atau tabel `jobs` + worker sederhana. Ingest **tidak boleh** jalan di request upload. |
| Validasi | **Zod** di semua batas (form, API, output LLM terstruktur) |
| Test | **Vitest** (unit), **Playwright** (alur utama) |
| Deploy | Vercel + DB terkelola |

Semua rahasia di `.env.local`; sediakan `.env.example` lengkap dengan komentar.

---

## 4. Model data (minimal)

```
users            id, name, email, image, created_at
courses          id, user_id, name, code (mis. "IF2110"), color, archived_at, created_at
documents        id, course_id, user_id, title, file_key, mime, page_count,
                 status ('queued'|'processing'|'ready'|'failed'), error, created_at
chunks           id, document_id, course_id, user_id, page_start, page_end,
                 content, token_count, embedding vector(N), tsv tsvector
                 -- index: HNSW pada embedding (cosine), GIN pada tsv
summaries        id, document_id, scope ('document'|'pages'), page_range, content_md, model, created_at
chats            id, course_id, user_id, title, created_at, updated_at
messages         id, chat_id, role ('user'|'assistant'), content, citations jsonb, created_at
quizzes          id, course_id, user_id, title, source_document_ids uuid[], created_at
quiz_questions   id, quiz_id, type ('mcq'|'short'), prompt, options jsonb, answer,
                 explanation, citation jsonb, order
quiz_attempts    id, quiz_id, user_id, answers jsonb, score, finished_at
```

**Setiap query wajib difilter `user_id`.** Buat helper `requireUser()` dan jangan pernah ambil data berdasarkan `id` saja.

---

## 5. Pipeline RAG (bagian paling penting — kerjakan dengan serius)

### 5.1 Ingest
1. Upload → simpan file → buat baris `documents` status `queued` → kirim job.
2. Worker: ekstrak teks **per halaman** (simpan nomor halaman). Bersihkan header/footer yang berulang di >50% halaman, perbaiki kata yang terpotong tanda hubung.
3. Chunking: ~500–800 token, overlap ~15%, **jangan memotong di tengah kalimat**, hormati batas heading kalau terdeteksi. Simpan `page_start`/`page_end`.
4. Embedding secara batch, retry dengan backoff, simpan.
5. Update status `ready` + `page_count`. Kalau gagal, simpan pesan error yang manusiawi ("PDF ini berupa hasil scan tanpa teks. Fitur OCR belum tersedia.").

### 5.2 Retrieval
1. Query rewrite (Haiku) memakai 4 pesan terakhir → pertanyaan mandiri.
2. **Hybrid search**: vector (cosine, top 20) + full-text Postgres (top 20) → gabungkan pakai **Reciprocal Rank Fusion** → ambil top 6–8.
3. Hanya cari di course aktif (opsional: filter dokumen tertentu yang dicentang user).

### 5.3 Generation
- System prompt: jawab **hanya** dari konteks; setiap klaim diberi penanda `[1]`, `[2]` yang merujuk ke chunk; kalau tidak ada di konteks, katakan dengan jujur.
- Kirim chunk dengan ID yang stabil. Setelah streaming selesai, parse penanda → simpan `citations` = `[{n, document_id, page, quote}]`. `quote` = kalimat paling relevan dari chunk (maks 200 karakter).
- Gunakan Bahasa Indonesia kecuali user bertanya dalam bahasa lain.

### 5.4 Evaluasi (wajib, ini pembeda portfolio)
- Folder `eval/` berisi 1–2 PDF contoh + `questions.jsonl` (≥25 pertanyaan dengan halaman jawaban yang benar).
- Script `pnpm eval` menghitung **recall@k** retrieval dan **ketepatan sitasi**, lalu mencetak tabel. Jalankan sebelum & sesudah mengubah chunking/retrieval; catat hasilnya di `README.md`.

---

## 6. Halaman & alur

1. **`/` (landing, belum login)** — lihat arahan desain di 8.5. Satu halaman, cepat, jujur.
2. **`/login`, `/register`** — form sederhana, error inline, tanpa ilustrasi.
3. **`/app` (beranda)** — daftar course sebagai **daftar/baris**, bukan grid kartu raksasa. Tiap baris: label warna, kode & nama course, jumlah dokumen, aktivitas terakhir ("Ditanya 2 jam lalu"). Tombol "Mata kuliah baru". Empty state: satu kalimat + satu tombol.
4. **`/app/c/[courseId]` (workspace)** — inti produk. Layout 3 kolom di desktop:
   - **Kiri (260px):** daftar dokumen dengan status + checkbox "pakai di chat", tombol upload (juga drag-and-drop ke seluruh area), daftar riwayat chat di bawahnya.
   - **Tengah (fleksibel):** chat. Input di bawah, multi-baris, `Enter` kirim, `Shift+Enter` baris baru. Tombol aksi cepat kecil di atas input: *Ringkas dokumen ini*, *Buat kuis*, *Jelaskan lebih sederhana*.
   - **Kanan (bisa ditutup, ~45%):** viewer PDF. Terbuka otomatis saat sitasi diklik.
   - Tablet: viewer jadi drawer. HP: tab bawah `Dokumen / Chat / Kuis`.
5. **`/app/c/[courseId]/quiz/[quizId]`** — satu soal per layar, navigasi keyboard (1–4 pilih opsi, Enter lanjut), progress bar tipis, hasil akhir berupa daftar soal benar/salah + pembahasan + sitasi.
6. **`/app/settings`** — profil, hapus akun & semua data (konfirmasi dengan mengetik nama akun).

**Dialog buat kuis:** pilih dokumen/halaman, jumlah soal (5/10/20), tipe, tingkat kesulitan. Output LLM wajib **JSON terstruktur divalidasi Zod**; kalau gagal validasi, retry sekali, lalu tampilkan error yang jelas.

---

## 7. Detail interaksi yang harus benar

- Streaming terasa instan: tampilkan indikator "Mencari di materi…" → "Menulis jawaban…" (teks status, bukan spinner berputar di tengah layar).
- Sitasi tampil sebagai **superscript bernomor** di jawaban + daftar sumber di bawah jawaban, format `Bab3-Graf.pdf · hlm. 14`. Hover → tooltip kutipan. Klik → viewer lompat + highlight.
- Tombol *Salin*, *Buat ulang*, dan 👍/👎 diganti ikon garis (Lucide) — feedback disimpan.
- Upload: progress per file, bisa banyak file sekaligus, batas ukuran jelas (mis. 25 MB), tolak tipe lain dengan pesan spesifik.
- Semua aksi destruktif bisa di-*undo* lewat toast 5 detik (soft delete), kecuali hapus akun.
- Shortcut: `/` fokus ke input chat, `Ctrl/Cmd+K` command palette (pindah course, chat baru, upload).
- Optimistic UI untuk rename/arsip.
- Tidak ada layout shift saat jawaban streaming atau gambar dimuat.

---

## 8. DESAIN — arah visual & larangan keras

### 8.1 Konsep: "Buku catatan yang rapi"
Rasanya seperti **meja belajar yang tertata**: kertas, tinta, stabilo, catatan pinggir. Tenang, padat informasi, fokus ke teks. Referensi rasa (bukan untuk ditiru mentah): tipografi editorial ala jurnal ilmiah, ketenangan Linear/Things, kepadatan informasi ala Readwise Reader. Produk ini dipakai berjam-jam — **ketenangan > kehebohan**.

### 8.2 Warna (definisikan sebagai CSS variables, light & dark)

| Token | Light | Dark | Kegunaan |
|---|---|---|---|
| `--paper` | `#F6F4EF` | `#141413` | latar halaman |
| `--surface` | `#FFFFFF` | `#1C1B19` | panel, input |
| `--ink` | `#1A1A18` | `#ECEAE4` | teks utama |
| `--ink-muted` | `#6B6960` | `#9A978D` | teks sekunder, metadata |
| `--rule` | `#E3DFD5` | `#2C2A26` | garis pemisah 1px |
| `--accent` | `#1F5C4A` (hijau tinta) | `#6FBF9F` | link, tombol utama, fokus |
| `--highlight` | `#FFE98A` | `#5C4F14` | sorotan kutipan, seperti stabilo |
| `--danger` | `#B3261E` | `#F2B8B5` | error |

Aturan: **satu warna aksen saja**. Warna label course hanya muncul sebagai titik/strip 3px kecil, bukan latar kartu penuh. Kontras teks minimal WCAG AA.

### 8.3 Tipografi
- **Judul / display:** serif dengan karakter — `Fraunces` atau `Newsreader` (Google Fonts). Dipakai hemat: judul halaman, nama course, angka skor kuis.
- **UI & isi:** `IBM Plex Sans` atau `Geist`. Isi jawaban AI 16px, line-height 1.65, lebar maks ~68 karakter.
- **Metadata / angka / sitasi:** `IBM Plex Mono` / `Geist Mono` 12–13px (mis. `hlm. 14`, `IF2110`, `3 dok`).
- Skala ketat: 12 / 13 / 14 / 16 / 20 / 28 / 40. Jangan ada ukuran lain.

### 8.4 Bentuk, ruang, gerak
- Radius kecil: 4px (input/tombol), 6px (panel). **Bukan** 16–24px membulat semua.
- Pemisahan pakai **garis 1px `--rule`** dan whitespace, **bukan** bayangan. Bayangan hanya untuk elemen melayang (menu, dialog, toast) dan tipis.
- Grid spasi 4px. Kepadatan sedang — ini alat kerja, bukan brosur.
- Ikon: **Lucide**, stroke 1.5, 16px. Tidak ada emoji di UI.
- Animasi fungsional saja, 120–180ms, `ease-out`. Hormati `prefers-reduced-motion`.
- Fokus keyboard terlihat jelas (outline 2px `--accent`, offset 2px).

### 8.5 Landing page
- Tanpa hero gradient. Di atas: judul serif besar yang **spesifik** (contoh: *"Tanya ke slide dosenmu. Dapat jawaban plus nomor halamannya."*), satu kalimat penjelas, satu tombol "Mulai gratis".
- Di bawahnya: **screenshot / rekaman asli aplikasi** (workspace dengan sitasi tersorot) — bukan ilustrasi 3D, bukan mockup HP melayang.
- Tiga bagian penjelas maksimal, masing-masing dengan potongan UI asli, tata letak asimetris (teks kiri, UI kanan, bergantian).
- Footer sederhana. Tanpa testimoni palsu, tanpa logo kampus palsu, tanpa angka "10.000+ pengguna" bohongan.

### 8.6 LARANGAN — tanda "AI slop" yang harus dihindari
- ❌ Gradient ungu/biru/pink, teks gradient, latar "aurora"/blob blur.
- ❌ Glassmorphism, efek glow, border neon.
- ❌ Ikon ✨ / sparkle / tongkat sihir untuk melambangkan AI. AI bukan sihir — fitur AI diberi label kata kerja biasa: *Ringkas*, *Buat kuis*, *Tanya*.
- ❌ Grid 3 kartu fitur dengan ikon di lingkaran berwarna.
- ❌ Semua elemen di tengah. Gunakan perataan kiri sebagai default.
- ❌ Kartu dengan bayangan besar + radius besar di mana-mana.
- ❌ Copy generik: "Unlock your potential", "Revolutionize your learning", "Powered by AI", "Seamless", "Supercharge". Tulis kalimat konkret tentang apa yang terjadi.
- ❌ Avatar robot / gelembung chat ala chatbot customer service. Jawaban AI tampil seperti **catatan di dokumen**: tanpa bubble, teks penuh lebar kolom, dengan garis tipis di kiri. Pesan user tampil sebagai baris kecil berlatar `--surface`.
- ❌ Ilustrasi stok / 3D / karakter kartun di empty state.
- ❌ Spinner besar di tengah layar. Pakai skeleton yang meniru bentuk konten atau teks status.
- ❌ Tampilan default shadcn yang tidak diubah sama sekali.

### 8.7 Microcopy (contoh yang benar)
- Empty course: *"Belum ada materi. Unggah PDF slide atau modul untuk mulai bertanya."*
- Tidak ada jawaban: *"Aku tidak menemukan ini di materi kamu. Mau jawaban umum di luar materi?"*
- Error ingest: *"Gagal memproses `Bab2.pdf`: file terkunci password."*
- Tombol: kata kerja spesifik — *Unggah materi*, *Buat 10 soal*, bukan *Submit* / *Continue*.

---

## 9. Kualitas teknis

- TypeScript `strict`, tanpa `any` kecuali benar-benar terpaksa (beri komentar).
- Server Components default; Client Components hanya untuk interaktivitas.
- Rate limit per user untuk endpoint chat & generate (mis. Upstash Ratelimit atau tabel sederhana).
- Batasi token konteks; tampilkan peringatan kalau course terlalu besar untuk dipakai sekaligus.
- Sanitasi markdown output AI (tanpa HTML mentah).
- Logging terstruktur untuk ingest & LLM call (durasi, token, model, error) — tanpa menyimpan isi dokumen ke log.
- Lighthouse halaman landing: Performance ≥ 90, Accessibility ≥ 95.
- Semua komponen bisa dipakai dengan keyboard; label ARIA untuk tombol ikon.

---

## 10. Struktur folder (arahan)

```
studymate/
  app/
    (marketing)/page.tsx
    (auth)/login, register
    app/
      page.tsx                    # beranda course
      c/[courseId]/page.tsx       # workspace
      c/[courseId]/quiz/[quizId]/page.tsx
      settings/page.tsx
    api/
      chat/route.ts               # streaming RAG
      upload/route.ts             # presigned URL
      inngest/route.ts
  components/ui/                  # primitif yang sudah di-restyle
  components/workspace/           # DocumentList, ChatPanel, Citation, PdfViewer
  lib/
    db/ (schema.ts, index.ts)
    rag/ (extract.ts, chunk.ts, embed.ts, retrieve.ts, prompt.ts, citations.ts)
    ai/ (models.ts)
    auth.ts
  eval/ (questions.jsonl, run.ts)
  styles/tokens.css
  DECISIONS.md
  README.md
```

---

## 11. README (bagian dari deliverable)

Wajib berisi: deskripsi 2 kalimat, GIF demo, link demo live, diagram arsitektur (Mermaid), penjelasan pipeline RAG, **tabel hasil eval** (sebelum/sesudah perbaikan), cara menjalankan lokal, daftar env var, dan keputusan teknis + trade-off penting.

---

## 12. Urutan kerja (fase)

Setiap fase diakhiri: aplikasi jalan, lint & typecheck bersih, commit dengan pesan jelas.

1. **Fondasi** — init Next.js + Tailwind + token desain (`tokens.css`, font, light/dark) + halaman `/styleguide` yang menampilkan semua warna, tipografi, tombol, input, toast. *Kriteria: styleguide sudah terlihat seperti arahan bagian 8, belum ada fitur.*
2. **Auth & course** — DB + Drizzle + Auth.js, CRUD course, beranda. *Kriteria: dua akun berbeda tidak bisa saling melihat course.*
3. **Upload & ingest** — storage, job, ekstraksi, chunking, embedding, status di UI. *Kriteria: PDF 50 halaman jadi `Siap` < 1 menit; PDF scan menampilkan error yang jelas.*
4. **Chat RAG + viewer** — hybrid retrieval, streaming, sitasi, viewer + highlight, riwayat chat, `eval/`. *Kriteria: recall@6 ≥ 0.8 di set eval; klik sitasi membuka halaman yang benar.*
5. **Ringkasan & kuis** — generate, simpan, kerjakan, skor, pembahasan. *Kriteria: output kuis selalu lolos validasi Zod; setiap pembahasan punya sitasi.*
6. **Poles** — landing page, responsif HP, command palette, empty/error states, aksesibilitas, Playwright untuk alur: daftar → buat course → unggah → tanya → klik sitasi → buat kuis.
7. **Deploy** — Vercel + DB produksi, README lengkap, rekam GIF demo.

Mulai dari **Fase 1**. Sebelum menulis kode, tampilkan rencana singkat Fase 1 (file yang akan dibuat), lalu kerjakan.
