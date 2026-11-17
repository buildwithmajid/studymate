import { splitSentences } from "./chunk";
import { keywords, normalize } from "./text";

/**
 * Sitasi berbasis penanda. Model menulis [S1], [S2] (atau [S1, S3]) setelah klaim.
 * Kutipan TIDAK diambil dari model: kode ini memilih kalimat di potongan sumber yang paling
 * cocok dengan klaim, lalu memetakannya ke halaman yang persis. Jadi kutipan yang tampil
 * selalu teks asli dari materi, dan penanda ke sumber yang tidak ada dibuang.
 */

const MAX_QUOTE = 200;

/** Kalimat di `content` yang paling banyak berbagi kata kunci dengan `claim`. */
export function bestSentence(claim: string, content: string): string {
  const sentences = splitSentences(content);
  if (sentences.length === 0) return truncate(content);
  const claimWords = new Set(keywords(claim));
  let best = sentences[0]!;
  let bestScore = -1;
  for (const s of sentences) {
    const words = keywords(s);
    if (words.length === 0) continue;
    const overlap = words.filter((w) => claimWords.has(w)).length;
    const score = overlap / Math.sqrt(words.length);
    if (score > bestScore) {
      bestScore = score;
      best = s;
    }
  }
  return truncate(best);
}

function truncate(s: string) {
  if (s.length <= MAX_QUOTE) return s;
  const cut = s.slice(0, MAX_QUOTE);
  return `${cut.slice(0, Math.max(cut.lastIndexOf(" "), MAX_QUOTE - 30))}…`;
}

/** Halaman (di rentang chunk) yang memuat kutipan; jatuh ke halaman awal chunk kalau tidak ketemu. */
export function pageForQuote(quote: string, pages: { page: number; text: string }[], fallback: number): number {
  const needle = normalize(quote.replace(/…$/, "")).slice(0, 80);
  if (!needle) return fallback;
  for (const p of pages) if (normalize(p.text).includes(needle)) return p.page;
  // Kutipan bisa menyeberang halaman: coba awalnya saja.
  const head = needle.slice(0, 40);
  for (const p of pages) if (normalize(p.text).includes(head)) return p.page;
  return fallback;
}

export type MarkerResolver = (sourceIndex: number, claim: string) => number | null;

const MARKER = /\[\s*S?\d+(?:\s*[,;]\s*S?\d+)*\s*\]/g;
const PARTIAL = /\[\s*S?[\d\s,;S]*$/;

/**
 * Mengubah aliran teks dari model: penanda [S2] → tautan markdown [n](#cite-n),
 * walaupun penanda terpotong di antara dua potongan stream.
 */
export class MarkerStream {
  private pending = "";
  private plain = "";

  constructor(private readonly resolve: MarkerResolver) {}

  push(delta: string): string {
    this.pending += delta;
    // Tahan ekor yang mungkin awal penanda yang belum selesai.
    const partial = this.pending.match(PARTIAL);
    let ready = this.pending;
    if (partial && partial.index !== undefined && this.pending.length - partial.index < 24) {
      ready = this.pending.slice(0, partial.index);
      this.pending = this.pending.slice(partial.index);
    } else {
      this.pending = "";
    }
    // Tahan juga spasi di ujung: kalau berikutnya penanda, spasinya dibuang.
    const ws = ready.match(/\s+$/);
    if (ws) {
      this.pending = ws[0] + this.pending;
      ready = ready.slice(0, -ws[0].length);
    }
    return this.convert(ready);
  }

  flush(): string {
    const rest = this.pending;
    this.pending = "";
    return this.convert(rest);
  }

  private convert(text: string): string {
    let out = "";
    let last = 0;
    for (const m of text.matchAll(MARKER)) {
      const before = text.slice(last, m.index);
      out += before;
      this.plain += before;
      const claim = lastClaim(this.plain);
      const numbers = (m[0].match(/\d+/g) ?? [])
        .map((x) => this.resolve(Number(x), claim))
        .filter((n): n is number => n !== null);
      const unique = [...new Set(numbers)];
      // Rapatkan ke kata sebelumnya: "lintasan [S1]" → "lintasan[1]".
      if (unique.length > 0) out = out.replace(/\s+$/, "");
      out += unique.map((n) => `[${n}](#cite-${n})`).join("");
      last = m.index + m[0].length;
    }
    const tail = text.slice(last);
    out += tail;
    this.plain += tail;
    return out;
  }
}

/** Kalimat terakhir sebelum penanda (klaim yang dikutip). */
function lastClaim(plain: string): string {
  const trimmed = plain.slice(-600);
  const parts = trimmed.split(/(?<=[.!?])\s+/);
  const last = parts.at(-1) ?? "";
  // Kalau penanda tepat setelah titik, klaimnya adalah kalimat sebelumnya.
  return last.trim().length < 8 && parts.length > 1 ? (parts.at(-2) ?? last) : last;
}
