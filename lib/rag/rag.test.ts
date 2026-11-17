import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { chunkPages, splitSentences } from "./chunk";
import { IngestError, extractPdf, joinLines, removeRepeatedEdges } from "./extract";

const fixture = (name: string) => new Uint8Array(readFileSync(path.join(__dirname, "../../test/fixtures", name)));

describe("extract", () => {
  it("menyambung kata yang terpotong tanda hubung", () => {
    expect(joinLines(["pembahasan algo-", "ritma penelusuran"])).toBe("pembahasan algoritma penelusuran");
    expect(joinLines(["n -", "1 sisi"])).toBe("n -\n1 sisi");
  });

  it("membuang header/footer berulang", () => {
    const bodies = ["Graf terhubung", "Pohon merentang", "Sirkuit Euler", "Pewarnaan graf"];
    const pages = bodies.map((b, i) => ["Matematika Diskrit", b, `Halaman ${i + 1} dari 4`]);
    expect(removeRepeatedEdges(pages)).toEqual(bodies.map((b) => [b]));
  });

  it("mengekstrak PDF 50 halaman per halaman", async () => {
    const pages = await extractPdf(fixture("graf-50hlm.pdf"));
    expect(pages).toHaveLength(50);
    expect(pages[3]!.page).toBe(4);
    expect(pages[3]!.text).toContain("Graf terhubung");
    expect(pages[0]!.text).toContain("algoritma penelusuran");
    expect(pages[0]!.text).not.toContain("IF2120 Matematika Diskrit - Bab 3 Graf");
    expect(pages[0]!.text).not.toContain("Halaman 1 dari 50");
  });

  it("menolak PDF hasil scan dengan pesan yang jelas", async () => {
    await expect(extractPdf(fixture("scan.pdf"))).rejects.toThrow(IngestError);
    await expect(extractPdf(fixture("scan.pdf"))).rejects.toThrow(/hasil scan/);
  });

  it("menolak file yang bukan PDF", async () => {
    await expect(extractPdf(fixture("bukan-pdf.pdf"))).rejects.toThrow(/bukan PDF/);
  });
});

describe("chunk", () => {
  it("memecah kalimat di . ! ? dan menggabung baris", () => {
    expect(splitSentences("Ini kalimat satu. Ini kalimat\ndua! Ini tiga?")).toEqual([
      "Ini kalimat satu.",
      "Ini kalimat dua!",
      "Ini tiga?",
    ]);
    // "n - 1 sisi." tidak dipotong karena tidak ada titik di tengah.
    expect(splitSentences("Pohon dengan n simpul memiliki n - 1 sisi.")).toHaveLength(1);
  });

  it("membuat chunk dalam batas token, dengan overlap dan rentang halaman", async () => {
    const pages = await extractPdf(fixture("graf-50hlm.pdf"));
    const chunks = chunkPages(pages);
    expect(chunks.length).toBeGreaterThan(10);
    for (const c of chunks) {
      expect(c.tokenCount).toBeLessThanOrEqual(800);
      expect(c.pageStart).toBeLessThanOrEqual(c.pageEnd);
      expect(c.content).toMatch(/[.!?]$/);
    }
    // Overlap: awal chunk kedua sudah muncul di akhir chunk pertama.
    const firstSentenceOf2 = splitSentences(chunks[1]!.content)[0]!;
    expect(chunks[0]!.content).toContain(firstSentenceOf2);
    expect(chunks.at(-1)!.pageEnd).toBe(50);
  });
});
