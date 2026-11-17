import type { PageText } from "./extract";

export type Chunk = {
  ordinal: number;
  content: string;
  pageStart: number;
  pageEnd: number;
  tokenCount: number;
};

export type ChunkOptions = {
  /** Target ukuran chunk dalam token (perkiraan). */
  targetTokens: number;
  /** Batas keras; kalimat yang lebih panjang dari ini dipecah per kata. */
  maxTokens: number;
  /** Porsi overlap dari chunk sebelumnya (0–0.5). */
  overlap: number;
};

const defaults: ChunkOptions = { targetTokens: 650, maxTokens: 800, overlap: 0.15 };

/** Perkiraan token: ~4 karakter per token (cukup untuk teks Indonesia/Inggris). */
export const estimateTokens = (s: string) => Math.ceil(s.length / 4);

type Sentence = { text: string; page: number; tokens: number };

/** Pecah teks menjadi kalimat tanpa memotong di tengah kalimat. */
export function splitSentences(text: string): string[] {
  const flat = text.replace(/\s*\n\s*/g, " ").replace(/\s+/g, " ").trim();
  if (!flat) return [];
  // Akhir kalimat: . ! ? (opsional tanda kutip/kurung) lalu spasi lalu huruf besar/angka/kutip.
  return flat
    .split(/(?<=[.!?]["”')\]]?)\s+(?=[A-Z0-9À-Ý"“(])/)
    .map((s) => s.trim())
    .filter(Boolean);
}

function splitLong(sentence: Sentence, maxTokens: number): Sentence[] {
  if (sentence.tokens <= maxTokens) return [sentence];
  const words = sentence.text.split(" ");
  const out: Sentence[] = [];
  let buf: string[] = [];
  for (const w of words) {
    buf.push(w);
    if (estimateTokens(buf.join(" ")) >= maxTokens) {
      const text = buf.join(" ");
      out.push({ text, page: sentence.page, tokens: estimateTokens(text) });
      buf = [];
    }
  }
  if (buf.length) {
    const text = buf.join(" ");
    out.push({ text, page: sentence.page, tokens: estimateTokens(text) });
  }
  return out;
}

export function chunkPages(pages: PageText[], options: Partial<ChunkOptions> = {}): Chunk[] {
  const opt = { ...defaults, ...options };
  const sentences: Sentence[] = pages.flatMap((p) =>
    splitSentences(p.text).flatMap((text) => splitLong({ text, page: p.page, tokens: estimateTokens(text) }, opt.maxTokens)),
  );

  const chunks: Chunk[] = [];
  let current: Sentence[] = [];
  let currentTokens = 0;

  const emit = () => {
    if (current.length === 0) return;
    const content = current.map((s) => s.text).join(" ");
    chunks.push({
      ordinal: chunks.length,
      content,
      pageStart: current[0]!.page,
      pageEnd: current.at(-1)!.page,
      tokenCount: estimateTokens(content),
    });
  };

  for (const s of sentences) {
    if (currentTokens + s.tokens > opt.targetTokens && current.length > 0) {
      emit();
      // Overlap: bawa kalimat terakhir sampai ~overlap * target token.
      const carry: Sentence[] = [];
      let carryTokens = 0;
      for (let i = current.length - 1; i >= 0; i--) {
        const prev = current[i]!;
        if (carryTokens + prev.tokens > opt.targetTokens * opt.overlap) break;
        carry.unshift(prev);
        carryTokens += prev.tokens;
      }
      current = carry;
      currentTokens = carryTokens;
    }
    current.push(s);
    currentTokens += s.tokens;
  }
  // Hindari chunk terakhir yang hanya berisi overlap dari chunk sebelumnya.
  const lastEmitted = chunks.at(-1);
  if (current.length && !(lastEmitted && lastEmitted.content.endsWith(current.map((s) => s.text).join(" ")))) {
    emit();
  }
  return chunks;
}
