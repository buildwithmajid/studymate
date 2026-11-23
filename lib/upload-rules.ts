/** Aturan unggah, dipakai di klien (cek cepat) dan server (cek sesungguhnya). */
export const MAX_UPLOAD_BYTES = 25 * 1024 * 1024;
export const MAX_DOCUMENTS_PER_COURSE = 100;

export type UploadKind = "pdf" | "pptx" | "docx";

export const MIME_BY_KIND: Record<UploadKind, string> = {
  pdf: "application/pdf",
  pptx: "application/vnd.openxmlformats-officedocument.presentationml.presentation",
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
};

export function detectUploadKind(name: string): UploadKind | null {
  const lower = name.toLowerCase();
  if (lower.endsWith(".pdf")) return "pdf";
  if (lower.endsWith(".pptx")) return "pptx";
  if (lower.endsWith(".docx")) return "docx";
  return null;
}

export function checkUploadFile(file: { name: string; size: number }): string | null {
  const lower = file.name.toLowerCase();
  const kind = detectUploadKind(lower);
  if (!kind) {
    if (/\.(ppt|doc|key|odp|odt)$/.test(lower)) {
      return `${file.name}: format lama belum didukung. Simpan ulang sebagai PDF, PPTX, atau DOCX.`;
    }
    return `${file.name}: hanya mendukung file PDF, PPTX, atau DOCX.`;
  }
  if (file.size === 0) return `${file.name}: file kosong.`;
  if (file.size > MAX_UPLOAD_BYTES) {
    return `${file.name}: ${formatBytes(file.size)}, melebihi batas ${formatBytes(MAX_UPLOAD_BYTES)}.`;
  }
  return null;
}

export function formatBytes(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toLocaleString("id-ID", { maximumFractionDigits: 1 })} MB`;
}
