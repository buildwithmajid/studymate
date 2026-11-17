import { describe, expect, it } from "vitest";
import { MarkerStream, bestSentence, pageForQuote } from "./cite";

describe("MarkerStream", () => {
  const make = () => {
    const calls: { source: number; claim: string }[] = [];
    // Sumber 1 dan 2 ada; sumber 9 tidak ada (harus dibuang).
    const stream = new MarkerStream((source, claim) => {
      calls.push({ source, claim });
      return source <= 2 ? source : null;
    });
    return { stream, calls };
  };

  it("mengubah penanda menjadi tautan sitasi", () => {
    const { stream } = make();
    const out = stream.push("Graf terhubung punya lintasan [S1]. Selesai.") + stream.flush();
    expect(out).toBe("Graf terhubung punya lintasan[1](#cite-1). Selesai.");
  });

  it("menangani penanda yang terpotong di antara potongan stream", () => {
    const { stream } = make();
    const out = ["Pohon tidak punya sirkuit [", "S", "2", "]", " dan terhubung."].map((d) => stream.push(d)).join("") + stream.flush();
    expect(out).toBe("Pohon tidak punya sirkuit[2](#cite-2) dan terhubung.");
  });

  it("menangani beberapa sumber dan membuang sumber yang tidak ada", () => {
    const { stream } = make();
    const out = stream.push("Klaim gabungan [S1, S2, S9].") + stream.flush();
    expect(out).toBe("Klaim gabungan[1](#cite-1)[2](#cite-2).");
  });

  it("tidak mengubah kurung biasa", () => {
    const { stream } = make();
    const out = stream.push("Rumus Euler [lihat bab 4] berlaku.") + stream.flush();
    expect(out).toBe("Rumus Euler [lihat bab 4] berlaku.");
  });

  it("mengirim kalimat klaim ke resolver", () => {
    const { stream, calls } = make();
    stream.push("Kalimat pertama. Graf bipartit dibagi dua himpunan [S1].");
    stream.flush();
    expect(calls[0]!.claim).toContain("Graf bipartit dibagi dua himpunan");
  });
});

describe("kutipan", () => {
  const content =
    "Graf G disebut terhubung jika untuk setiap pasang simpul terdapat lintasan. Komponen terhubung adalah subgraf terhubung maksimal dari G. Contoh soal ada di akhir bab.";

  it("memilih kalimat yang paling cocok dengan klaim", () => {
    expect(bestSentence("Apa itu komponen terhubung maksimal?", content)).toBe(
      "Komponen terhubung adalah subgraf terhubung maksimal dari G.",
    );
  });

  it("memetakan kutipan ke halaman yang persis", () => {
    const pages = [
      { page: 14, text: "Graf G disebut terhubung jika untuk setiap\npasang simpul terdapat lintasan." },
      { page: 15, text: "Komponen terhubung adalah subgraf\nterhubung maksimal dari G." },
    ];
    expect(pageForQuote("Komponen terhubung adalah subgraf terhubung maksimal dari G.", pages, 14)).toBe(15);
    expect(pageForQuote("Kalimat yang tidak ada.", pages, 14)).toBe(14);
  });
});
