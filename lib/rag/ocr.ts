import { mkdirSync } from "node:fs";
import path from "node:path";
import type { PDFDocumentProxy } from "pdfjs-dist/types/src/display/api";

const MAX_OCR_PAGES = 40;
const OCR_SCALE = 1.5;
const PAGE_TIMEOUT_MS = 15_000;

function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T | null> {
  return Promise.race([
    promise,
    new Promise<null>((resolve) => setTimeout(() => resolve(null), ms)),
  ]);
}

/**
 * Jalankan OCR lokal (Tesseract.js, bahasa Indonesia + Inggris) pada halaman-halaman PDF
 * yang hampir tidak memiliki teks (slide berbasis gambar atau hasil scan).
 * Mengembalikan Map<nomorHalaman, teksBersih>.
 */
export async function ocrPdfPages(doc: PDFDocumentProxy, pageNumbers: number[]): Promise<Map<number, string>> {
  const result = new Map<number, string>();
  const targets = pageNumbers.slice(0, MAX_OCR_PAGES);
  if (targets.length === 0) return result;

  const canvasMod = await import("@napi-rs/canvas");
  const { createCanvas } = canvasMod;
  // pdfjs-dist memakai DOMMatrix / Path2D saat me-render halaman ke canvas di Node.
  const g = globalThis as Record<string, unknown>;
  if (!g.DOMMatrix && canvasMod.DOMMatrix) g.DOMMatrix = canvasMod.DOMMatrix;
  if (!g.Path2D && canvasMod.Path2D) g.Path2D = canvasMod.Path2D;
  if (!g.ImageData && canvasMod.ImageData) g.ImageData = canvasMod.ImageData;

  const cachePath = process.env.VERCEL ? "/tmp/tessdata" : path.join(process.cwd(), ".data", "tessdata");
  mkdirSync(cachePath, { recursive: true });

  const { createWorker } = await import("tesseract.js");
  const worker = await createWorker(["ind", "eng"], 1, {
    cachePath,
    logger: () => {},
  });

  try {
    for (const pageNum of targets) {
      const page = await doc.getPage(pageNum);
      try {
        const viewport = page.getViewport({ scale: OCR_SCALE });
        const width = Math.max(1, Math.ceil(viewport.width));
        const height = Math.max(1, Math.ceil(viewport.height));
        const canvas = createCanvas(width, height);
        const context = canvas.getContext("2d");

        // Latar putih eksplisit agar teks di slide transparan terbaca tajam oleh Tesseract.
        context.fillStyle = "#ffffff";
        context.fillRect(0, 0, width, height);

        await page.render({
          canvasContext: context as unknown as CanvasRenderingContext2D,
          canvas: canvas as unknown as HTMLCanvasElement,
          viewport,
        }).promise;

        const png = canvas.toBuffer("image/png");
        const recognized = await withTimeout(worker.recognize(png), PAGE_TIMEOUT_MS);
        if (!recognized) continue;
        const {
          data: { text },
        } = recognized;

        const cleaned = text
          .split(/\r?\n/)
          .map((line) => line.replace(/\s+/g, " ").trim())
          .filter(Boolean)
          .join("\n");
        if (cleaned) result.set(pageNum, cleaned);
      } finally {
        page.cleanup();
      }
    }
  } finally {
    await worker.terminate();
  }

  return result;
}
