import JSZip from "jszip";
import { describe, expect, it } from "vitest";
import { checkUploadFile, detectUploadKind } from "@/lib/upload-rules";
import { extractPptx } from "./office";

describe("office & upload rules", () => {
  it("menerima PDF, PPTX, DOCX dan menolak format lama", () => {
    expect(detectUploadKind("Slide-1.PPTX")).toBe("pptx");
    expect(detectUploadKind("Modul.docx")).toBe("docx");
    expect(checkUploadFile({ name: "Slide.pptx", size: 1024 })).toBeNull();
    expect(checkUploadFile({ name: "Modul.docx", size: 2048 })).toBeNull();
    expect(checkUploadFile({ name: "Lama.ppt", size: 1024 })).toMatch(/format lama/);
    expect(checkUploadFile({ name: "Gambar.png", size: 1024 })).toMatch(/PDF, PPTX, atau DOCX/);
  });

  it("mengekstrak teks per slide dan speaker notes dari PPTX", async () => {
    const zip = new JSZip();
    zip.file(
      "ppt/slides/slide1.xml",
      `<p:sld><p:cSld><p:spTree><p:sp><p:txBody><a:p><a:r><a:t>Keterampilan Komunikasi &amp; Empati</a:t></a:r></a:p><a:p><a:r><a:t>Mendengarkan aktif meningkatkan kepercayaan tim.</a:t></a:r></a:p></p:txBody></p:sp></p:spTree></p:cSld></p:sld>`,
    );
    zip.file(
      "ppt/notesSlides/notesSlide1.xml",
      `<p:notes><a:p><a:r><a:t>Catatan dosen: berikan contoh kasus di kelas.</a:t></a:r></a:p></p:notes>`,
    );
    zip.file(
      "ppt/slides/slide2.xml",
      `<p:sld><p:cSld><p:spTree><p:sp><p:txBody><a:p><a:r><a:t>Umpan balik konstruktif fokus pada perilaku, bukan pribadi.</a:t></a:r></a:p></p:txBody></p:sp></p:spTree></p:cSld></p:sld>`,
    );
    const bytes = new Uint8Array(await zip.generateAsync({ type: "uint8array" }));
    const pages = await extractPptx(bytes);
    expect(pages).toHaveLength(2);
    expect(pages[0]!.page).toBe(1);
    expect(pages[0]!.text).toContain("Keterampilan Komunikasi & Empati");
    expect(pages[0]!.text).toContain("Catatan dosen");
    expect(pages[1]!.page).toBe(2);
    expect(pages[1]!.text).toContain("Umpan balik konstruktif");
  });
});
