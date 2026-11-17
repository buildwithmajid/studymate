/**
 * Rujukan halaman di ringkasan. Model menulis [hlm. 12] (atau [hlm 12–13]);
 * aliran teks diubah menjadi tautan [hlm. 12](#page-12). Nomor halaman di luar
 * dokumen dibuang. Aman walau penanda terpotong di antara potongan stream.
 */

const MARKER = /\[\s*hlm\.?\s*(\d+)(?:\s*[–-]\s*(\d+))?\s*\]/gi;
const PARTIAL = /\[\s*(h(l(m\.?)?)?)?\s*[\d\s–-]*$/i;

export class PageMarkerStream {
  private pending = "";

  constructor(private readonly pageCount: number) {}

  push(delta: string): string {
    this.pending += delta;
    const partial = this.pending.match(PARTIAL);
    let ready = this.pending;
    if (partial && partial.index !== undefined && this.pending.length - partial.index < 20) {
      ready = this.pending.slice(0, partial.index);
      this.pending = this.pending.slice(partial.index);
    } else {
      this.pending = "";
    }
    return this.convert(ready);
  }

  flush(): string {
    const rest = this.pending;
    this.pending = "";
    return this.convert(rest);
  }

  private convert(text: string) {
    return text.replace(MARKER, (_m, a: string) => {
      const page = Number(a);
      return page >= 1 && page <= this.pageCount ? `[hlm. ${page}](#page-${page})` : "";
    });
  }
}

/** Gabungkan teks halaman dengan penanda yang dibaca model. */
export function formatPages(pages: { page: number; text: string }[]) {
  return pages.map((p) => `--- Halaman ${p.page} ---\n${p.text}`).join("\n\n");
}

/** Kelompokkan halaman berurutan sampai ±maxChars per kelompok (untuk dokumen yang sangat panjang). */
export function groupPages<T extends { text: string }>(pages: T[], maxChars: number): T[][] {
  const groups: T[][] = [];
  let current: T[] = [];
  let size = 0;
  for (const p of pages) {
    if (size + p.text.length > maxChars && current.length > 0) {
      groups.push(current);
      current = [];
      size = 0;
    }
    current.push(p);
    size += p.text.length;
  }
  if (current.length) groups.push(current);
  return groups;
}
