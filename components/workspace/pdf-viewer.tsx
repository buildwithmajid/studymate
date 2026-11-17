"use client";

import { ChevronLeft, ChevronRight, X } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { Document, Page, pdfjs } from "react-pdf";
import "react-pdf/dist/Page/TextLayer.css";
import { Button } from "@/components/ui/button";

// Harus diset di modul yang sama dengan <Document>/<Page> (lihat README react-pdf).
pdfjs.GlobalWorkerOptions.workerSrc = new URL("pdfjs-dist/build/pdf.worker.min.mjs", import.meta.url).toString();

export type ViewerTarget = { documentId: string; title: string; page: number; quote?: string; nonce: number };

const norm = (s: string) => s.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();
const escapeHtml = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

/**
 * Viewer PDF satu halaman. Kutipan sitasi disorot di text layer: setiap potongan teks
 * yang (setelah dinormalkan) merupakan bagian dari kutipan diberi <mark>.
 */
export default function PdfViewer({ target, onClose }: { target: ViewerTarget; onClose: () => void }) {
  const [page, setPage] = useState(target.page);
  const [numPages, setNumPages] = useState<number | null>(null);
  const [width, setWidth] = useState(560);
  const bodyRef = useRef<HTMLDivElement>(null);

  // Target baru (sitasi lain diklik) me-remount komponen ini lewat `key` di pemanggil.

  useEffect(() => {
    const el = bodyRef.current;
    if (!el) return;
    const ro = new ResizeObserver(([entry]) => {
      if (entry) setWidth(Math.max(240, Math.floor(entry.contentRect.width) - 32));
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const quote = target.quote && page === target.page ? norm(target.quote.replace(/…$/, "")) : "";

  // Sorot potongan teks yang utuh ada di kutipan, atau yang ≥70% katanya ada di kutipan
  // (baris PDF sering memuat sisa kalimat sebelumnya, mis. "Definisi (hlm. 7). Graf ...").
  const renderText = useCallback(
    ({ str }: { str: string }) => {
      const piece = norm(str);
      if (quote && piece.length >= 3) {
        const quoteWords = new Set(quote.split(" "));
        const words = piece.split(" ").filter(Boolean);
        const inQuote = words.filter((w) => quoteWords.has(w)).length;
        if (quote.includes(piece) || (words.length >= 4 && inQuote / words.length >= 0.7)) {
          return `<mark class="pdf-hl">${escapeHtml(str)}</mark>`;
        }
      }
      return escapeHtml(str);
    },
    [quote],
  );

  const scrollToHighlight = useCallback(() => {
    bodyRef.current?.querySelector("mark.pdf-hl")?.scrollIntoView({ block: "center", behavior: "smooth" });
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div className="flex h-full min-h-0 flex-col bg-surface">
      <header className="flex items-center gap-2 border-b border-rule px-3 py-2">
        <div className="min-w-0 flex-1">
          <p className="truncate text-ui font-medium text-ink" title={target.title}>
            {target.title}
          </p>
          <p className="font-mono text-meta text-ink-muted">
            hlm. {page}
            {numPages ? ` / ${numPages}` : ""}
          </p>
        </div>
        <Button size="icon" variant="ghost" aria-label="Halaman sebelumnya" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>
          <ChevronLeft />
        </Button>
        <Button
          size="icon"
          variant="ghost"
          aria-label="Halaman berikutnya"
          disabled={numPages !== null && page >= numPages}
          onClick={() => setPage((p) => p + 1)}
        >
          <ChevronRight />
        </Button>
        <Button size="icon" variant="ghost" aria-label="Tutup dokumen" onClick={onClose}>
          <X />
        </Button>
      </header>

      <div ref={bodyRef} className="min-h-0 flex-1 overflow-auto bg-paper p-4">
        <Document
          file={`/api/documents/${target.documentId}/file`}
          onLoadSuccess={({ numPages: n }) => setNumPages(n)}
          loading={<p className="font-mono text-meta text-ink-muted">Membuka dokumen…</p>}
          error={<p className="text-small text-danger">Dokumen tidak bisa dibuka.</p>}
        >
          <Page
            key={`${page}-${quote}`}
            pageNumber={page}
            width={width}
            renderAnnotationLayer={false}
            customTextRenderer={renderText}
            onRenderTextLayerSuccess={scrollToHighlight}
            className="mx-auto w-fit shadow-float"
            loading={<div style={{ width, height: width * 1.41 }} className="bg-surface" />}
          />
        </Document>
      </div>
    </div>
  );
}
