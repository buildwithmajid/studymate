import { describe, expect, it } from "vitest";
import { PageMarkerStream, groupPages } from "./pages";

describe("PageMarkerStream", () => {
  it("mengubah [hlm. N] menjadi tautan halaman", () => {
    const s = new PageMarkerStream(50);
    expect(s.push("Pohon punya n - 1 sisi [hlm. 9].") + s.flush()).toBe("Pohon punya n - 1 sisi [hlm. 9](#page-9).");
  });

  it("menangani penanda terpotong dan rentang halaman", () => {
    const s = new PageMarkerStream(50);
    const out = ["Euler [h", "lm 22", "–23] dan", " Prim [hlm.", " 12]."].map((d) => s.push(d)).join("") + s.flush();
    expect(out).toBe("Euler [hlm. 22](#page-22) dan Prim [hlm. 12](#page-12).");
  });

  it("membuang halaman di luar dokumen", () => {
    const s = new PageMarkerStream(10);
    expect(s.push("Klaim [hlm. 99].") + s.flush()).toBe("Klaim .");
  });

  it("tidak mengubah kurung lain", () => {
    const s = new PageMarkerStream(10);
    expect(s.push("Lihat [catatan] dan [2].") + s.flush()).toBe("Lihat [catatan] dan [2].");
  });
});

describe("groupPages", () => {
  it("mengelompokkan halaman tanpa melebihi batas", () => {
    const pages = Array.from({ length: 5 }, (_, i) => ({ page: i + 1, text: "x".repeat(40) }));
    expect(groupPages(pages, 100).map((g) => g.map((p) => p.page))).toEqual([[1, 2], [3, 4], [5]]);
  });
});
