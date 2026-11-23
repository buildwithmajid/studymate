/**
 * Ekstraksi teks PDF per halaman (pdfjs-dist, berjalan di Node).
 * - Menyusun ulang baris dari koordinat item teks.
 * - Membuang header/footer yang berulang di banyak halaman.
 * - Menyambung kata yang terpotong tanda hubung di akhir baris.
 * Error yang bisa dijelaskan ke user dilempar sebagai IngestError (pesan Bahasa Indonesia).
 */

import { ocrPdfPages } from "./ocr";

export type PageText = { page: number; text: string };

export class IngestError extends Error {
  constructor(public readonly userMessage: string) {
    super(userMessage);
    this.name = "IngestError";
  }
}

type TextItem = { str: string; transform: number[]; width: number };

/** Rata-rata karakter per halaman di bawah ini dianggap PDF hasil scan. */
const MIN_CHARS_PER_PAGE = 40;

export async function extractPdf(data: Uint8Array): Promise<PageText[]> {
  const { getDocument, VerbosityLevel } = await import("pdfjs-dist/legacy/build/pdf.mjs");

  const task = getDocument({
    // pdfjs mengambil alih buffer; salin agar pemanggil tetap bisa memakai datanya.
    data: new Uint8Array(data),
    useSystemFonts: false,
    disableFontFace: true,
    verbosity: VerbosityLevel.ERRORS,
  });
  let doc;
  try {
    doc = await task.promise;
  } catch (err) {
    await task.destroy();
    const name = (err as { name?: string })?.name;
    if (name === "PasswordException") {
      throw new IngestError("File terkunci password. Buka kuncinya lalu unggah ulang.");
    }
    if (name === "InvalidPDFException") {
      throw new IngestError("File ini rusak atau bukan PDF yang valid.");
    }
    throw err;
  }

  try {
    const rawPages: string[][] = [];
    for (let p = 1; p <= doc.numPages; p++) {
      const page = await doc.getPage(p);
      const content = await page.getTextContent();
      rawPages.push(toLines(content.items.filter((i): i is TextItem & typeof i => "str" in i)));
      page.cleanup();
    }

    const cleaned = removeRepeatedEdges(rawPages);
    let pages = cleaned.map((lines, i) => ({ page: i + 1, text: joinLines(lines) }));

    const countChars = (list: PageText[]) => list.reduce((n, p) => n + p.text.replace(/\s/g, "").length, 0);
    let totalChars = countChars(pages);

    // Jika sebagian besar halaman berupa gambar/scan, jalankan OCR lokal pada halaman yang minim teks.
    if (pages.length > 0 && totalChars / pages.length < MIN_CHARS_PER_PAGE) {
      const sparsePages = pages
        .filter((p) => p.text.replace(/\s/g, "").length < MIN_CHARS_PER_PAGE)
        .map((p) => p.page);
      try {
        const ocrTexts = await ocrPdfPages(doc, sparsePages);
        if (ocrTexts.size > 0) {
          pages = pages.map((p) => {
            const recognized = ocrTexts.get(p.page);
            if (!recognized) return p;
            // Gabungkan jika teks asli hanya sedikit (mis. judul halaman) dan belum ada di hasil OCR.
            const combined =
              p.text.length > 3 && !recognized.toLowerCase().includes(p.text.toLowerCase())
                ? `${p.text}\n${recognized}`
                : recognized;
            return { page: p.page, text: combined };
          });
          totalChars = countChars(pages);
        }
      } catch (ocrErr) {
        console.error(JSON.stringify({ scope: "ocr", msg: "fallback_error", error: String(ocrErr) }));
      }
    }

    if (pages.length === 0 || totalChars / pages.length < MIN_CHARS_PER_PAGE) {
      throw new IngestError(
        "Hampir tidak ada teks yang bisa dibaca, termasuk setelah OCR. Kemungkinan PDF ini hasil scan yang terlalu buram atau kosong.",
      );
    }
    return pages;
  } finally {
    await task.destroy();
  }
}

/** Kelompokkan item teks menjadi baris berdasarkan posisi y, urut atas → bawah, kiri → kanan. */
export function toLines(items: TextItem[]): string[] {
  const parts = items
    .filter((i) => i.str.trim().length > 0)
    .map((i) => ({ str: i.str, x: i.transform[4] ?? 0, y: i.transform[5] ?? 0, w: i.width }))
    .sort((a, b) => b.y - a.y || a.x - b.x);

  const lines: { y: number; parts: typeof parts }[] = [];
  for (const part of parts) {
    const line = lines.at(-1);
    if (line && Math.abs(line.y - part.y) <= 2) line.parts.push(part);
    else lines.push({ y: part.y, parts: [part] });
  }

  return lines.map((line) => {
    const sorted = line.parts.sort((a, b) => a.x - b.x);
    let out = "";
    let prevEnd = -Infinity;
    for (const p of sorted) {
      const gap = p.x - prevEnd;
      if (out && gap > 1 && !out.endsWith(" ") && !p.str.startsWith(" ")) out += " ";
      out += p.str;
      prevEnd = p.x + p.w;
    }
    return out.replace(/\s+/g, " ").trim();
  });
}

const EDGE_LINES = 2;
const normalizeEdge = (s: string) => s.toLowerCase().replace(/\d+/g, "#").replace(/\s+/g, " ").trim();

/** Buang baris di 2 baris teratas/terbawah yang muncul (setelah angka dinormalkan) di ≥50% halaman. */
export function removeRepeatedEdges(pages: string[][]): string[][] {
  if (pages.length < 3) return pages;
  const counts = new Map<string, number>();
  for (const lines of pages) {
    const edges = new Set([...lines.slice(0, EDGE_LINES), ...lines.slice(-EDGE_LINES)].map(normalizeEdge));
    for (const e of edges) if (e) counts.set(e, (counts.get(e) ?? 0) + 1);
  }
  const threshold = Math.max(3, Math.ceil(pages.length * 0.5));
  const repeated = new Set([...counts].filter(([, n]) => n >= threshold).map(([k]) => k));
  if (repeated.size === 0) return pages;

  return pages.map((lines) =>
    lines.filter((line, i) => {
      const atEdge = i < EDGE_LINES || i >= lines.length - EDGE_LINES;
      return !(atEdge && repeated.has(normalizeEdge(line)));
    }),
  );
}

/** Sambung baris; kata terpotong "algo-" + "ritma" menjadi "algoritma". */
export function joinLines(lines: string[]): string {
  let out = "";
  for (const line of lines) {
    if (!line) continue;
    if (/[A-Za-zÀ-ÿ]-$/.test(out) && /^[a-zà-ÿ]/.test(line)) {
      out = out.slice(0, -1) + line;
    } else {
      out += (out ? "\n" : "") + line;
    }
  }
  return out;
}
