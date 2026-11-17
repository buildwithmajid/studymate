import "server-only";
import OpenAI from "openai";

/**
 * Klien LLM lewat OpenRouter (API kompatibel OpenAI).
 *   OPENROUTER_API_KEY  wajib untuk tanya jawab
 *   CHAT_MODEL          default openai/gpt-6-luna
 *   UTILITY_MODEL       untuk tugas kecil (menulis ulang pertanyaan); default = CHAT_MODEL
 */
export const llmEnabled = Boolean(process.env.OPENROUTER_API_KEY);
export const CHAT_MODEL = process.env.CHAT_MODEL || "openai/gpt-6-luna";
export const UTILITY_MODEL = process.env.UTILITY_MODEL || CHAT_MODEL;

let client: OpenAI | null = null;

export function llm(): OpenAI {
  client ??= new OpenAI({
    apiKey: process.env.OPENROUTER_API_KEY,
    // Bisa diarahkan ke server lain yang kompatibel OpenAI (mis. server tiruan untuk tes).
    baseURL: process.env.OPENROUTER_BASE_URL || "https://openrouter.ai/api/v1",
    timeout: 90_000,
    maxRetries: 2,
  });
  return client;
}

export type HistoryTurn = { role: "user" | "assistant"; content: string };

/**
 * Ubah pertanyaan lanjutan ("kalau yang tadi?") menjadi pertanyaan mandiri untuk pencarian.
 * Gagal → pakai pertanyaan asli; pencarian tidak boleh berhenti karena langkah ini.
 */
export async function rewriteQuery(history: HistoryTurn[], question: string, signal?: AbortSignal) {
  if (history.length === 0) return question;
  const transcript = history
    .slice(-4)
    .map((t) => `${t.role === "user" ? "Mahasiswa" : "Asisten"}: ${t.content.slice(0, 800)}`)
    .join("\n");
  try {
    const res = await llm().chat.completions.create(
      {
        model: UTILITY_MODEL,
        messages: [
          {
            role: "system",
            content:
              "Tulis ulang pertanyaan terakhir mahasiswa menjadi satu pertanyaan mandiri yang bisa dipahami tanpa percakapan sebelumnya, untuk dipakai mencari di materi kuliah. Pertahankan istilah teknis. Balas hanya dengan pertanyaannya.",
          },
          { role: "user", content: `${transcript}\n\nPertanyaan terakhir: ${question}` },
        ],
      },
      { signal },
    );
    const text = res.choices[0]?.message?.content?.trim();
    return text && text.length < 500 ? text : question;
  } catch (err) {
    if (signal?.aborted) throw err;
    console.error(JSON.stringify({ scope: "llm", msg: "rewrite_error", error: String(err) }));
    return question;
  }
}

export const SYSTEM_MATERIAL = `Kamu adalah asisten belajar di StudyMate. Kamu menjawab pertanyaan mahasiswa tentang materi kuliah mereka.

Aturan:
- Jawab HANYA berdasarkan sumber di pesan terakhir (bertanda [S1], [S2], dan seterusnya). Jangan memakai pengetahuan di luar sumber.
- Akhiri setiap kalimat yang memuat fakta dari sumber dengan penanda sumbernya, misalnya: "Graf terhubung punya sirkuit Euler jika setiap simpulnya berderajat genap [S2]." Pakai hanya nomor sumber yang ada.
- Jika sumber tidak memuat jawabannya, tulis persis "Aku tidak menemukan ini di materi kamu." lalu, bila ada, satu kalimat tentang bagian materi yang paling dekat. Jangan mengarang.
- Pakai Bahasa Indonesia yang santai tapi jelas (sapa dengan "kamu"), kecuali mahasiswa bertanya dalam bahasa lain.
- Ringkas: biasanya 2 sampai 5 kalimat atau daftar pendek. Markdown seperlunya (**tebal**, daftar). Tanpa judul, tanpa emoji, tanpa salam pembuka.`;

export const SYSTEM_SUMMARY = `Kamu membuat ringkasan materi kuliah untuk mahasiswa yang sedang belajar untuk ujian.

Aturan:
- Hanya dari teks materi yang diberikan. Jangan menambah fakta dari luar.
- Struktur: satu paragraf gambaran umum (2 sampai 3 kalimat), lalu topik-topik utama. Tiap topik diawali judul tebal dalam satu baris (**Nama topik**), diikuti 2 sampai 4 poin singkat.
- Akhiri setiap poin dengan rujukan halaman sumbernya, misalnya [hlm. 12]. Pakai hanya nomor halaman yang ada di penanda "--- Halaman N ---".
- Utamakan definisi, syarat, rumus, dan perbedaan istilah yang sering tertukar.
- Bahasa Indonesia yang jelas. Maksimal sekitar 400 kata. Tanpa emoji, tanpa salam pembuka.`;

export const SYSTEM_SUMMARY_MERGE = `Kamu menggabungkan beberapa ringkasan bagian dari satu dokumen kuliah menjadi satu ringkasan utuh.

Aturan:
- Pertahankan rujukan halaman [hlm. N] apa adanya pada poin yang kamu pakai.
- Struktur: satu paragraf gambaran umum, lalu topik utama dengan judul tebal (**Nama topik**) dan 2 sampai 4 poin.
- Buang pengulangan. Maksimal sekitar 500 kata. Bahasa Indonesia, tanpa emoji.`;

export const SYSTEM_GENERAL =`Kamu adalah asisten belajar di StudyMate. Pertanyaan ini TIDAK ditemukan di materi kuliah mahasiswa, jadi kamu menjawab dari pengetahuan umum.

Aturan:
- Jawab ringkas dan akurat. Jika tidak yakin, katakan dengan jujur.
- Jangan menulis penanda sumber seperti [S1].
- Pakai Bahasa Indonesia yang santai tapi jelas (sapa dengan "kamu"), kecuali mahasiswa bertanya dalam bahasa lain.
- Biasanya 2 sampai 5 kalimat atau daftar pendek. Markdown seperlunya. Tanpa judul, tanpa emoji, tanpa salam pembuka.`;
