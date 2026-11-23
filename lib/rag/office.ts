import JSZip from "jszip";
import mammoth from "mammoth";
import { IngestError, type PageText } from "./extract";

const CHARS_PER_DOCX_PAGE = 2500;

function decodeXml(s: string): string {
  return s
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n)))
    .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCharCode(parseInt(n, 16)));
}

function extractXmlText(xml: string): string {
  // Pisahkan tiap paragraf <a:p> agar struktur baris/bullet slide terjaga.
  const paragraphs = xml.match(/<a:p\b[\s\S]*?<\/a:p>/g) ?? [];
  const lines: string[] = [];
  for (const p of paragraphs) {
    const tokens = [...p.matchAll(/<a:t\b[^>]*>([\s\S]*?)<\/a:t>/g)].map((m) => decodeXml(m[1] ?? ""));
    const line = tokens.join("").replace(/\s+/g, " ").trim();
    if (line) lines.push(line);
  }
  return lines.join("\n");
}

/** Ekstrak teks slide per slide dari file PowerPoint (.pptx). */
export async function extractPptx(data: Uint8Array): Promise<PageText[]> {
  let zip: JSZip;
  try {
    zip = await JSZip.loadAsync(data);
  } catch {
    throw new IngestError("File PPTX ini rusak atau bukan arsip PowerPoint yang valid.");
  }

  const slideFiles = Object.keys(zip.files)
    .filter((name) => /^ppt\/slides\/slide\d+\.xml$/i.test(name))
    .sort((a, b) => {
      const na = Number(a.match(/slide(\d+)\.xml/i)?.[1] ?? 0);
      const nb = Number(b.match(/slide(\d+)\.xml/i)?.[1] ?? 0);
      return na - nb;
    });

  if (slideFiles.length === 0) {
    throw new IngestError("Tidak ada slide yang ditemukan di file PPTX ini.");
  }

  const pages: PageText[] = [];
  for (let i = 0; i < slideFiles.length; i++) {
    const slideXml = await zip.file(slideFiles[i]!)!.async("string");
    let text = extractXmlText(slideXml);
    // Sertakan catatan dosen (speaker notes) jika ada pada slide ini.
    const num = Number(slideFiles[i]!.match(/slide(\d+)\.xml/i)?.[1] ?? i + 1);
    const notesFile = zip.file(`ppt/notesSlides/notesSlide${num}.xml`);
    if (notesFile) {
      const notes = extractXmlText(await notesFile.async("string"));
      if (notes) text = text ? `${text}\n${notes}` : notes;
    }
    pages.push({ page: i + 1, text });
  }

  const totalChars = pages.reduce((n, p) => n + p.text.replace(/\s/g, "").length, 0);
  if (totalChars < 20) {
    throw new IngestError("Hampir tidak ada teks di file PPTX ini. Kemungkinan semua slide berupa gambar.");
  }
  return pages;
}

/** Ekstrak teks dari file Word (.docx) dan pecah menjadi halaman virtual untuk sitasi. */
export async function extractDocx(data: Uint8Array): Promise<PageText[]> {
  let raw = "";
  try {
    const res = await mammoth.extractRawText({ buffer: Buffer.from(data) });
    raw = res.value;
  } catch {
    throw new IngestError("File DOCX ini rusak atau bukan dokumen Word yang valid.");
  }

  const paragraphs = raw
    .split(/\r?\n+/)
    .map((p) => p.replace(/\s+/g, " ").trim())
    .filter(Boolean);

  if (paragraphs.length === 0 || paragraphs.join("").replace(/\s/g, "").length < 20) {
    throw new IngestError("Hampir tidak ada teks yang bisa dibaca di file DOCX ini.");
  }

  const pages: PageText[] = [];
  let buf: string[] = [];
  let len = 0;
  for (const p of paragraphs) {
    if (buf.length > 0 && len + p.length > CHARS_PER_DOCX_PAGE) {
      pages.push({ page: pages.length + 1, text: buf.join("\n") });
      buf = [];
      len = 0;
    }
    buf.push(p);
    len += p.length;
  }
  if (buf.length > 0) pages.push({ page: pages.length + 1, text: buf.join("\n") });
  return pages;
}
