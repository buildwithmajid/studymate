/** Aturan unggah, dipakai di klien (cek cepat) dan server (cek sesungguhnya). */
export const MAX_UPLOAD_BYTES = 25 * 1024 * 1024;
export const MAX_DOCUMENTS_PER_COURSE = 100;

export function checkUploadFile(file: { name: string; size: number }): string | null {
  const lower = file.name.toLowerCase();
  if (/\.(pptx?|docx?|key|odp|odt)$/.test(lower)) {
    return `${file.name}: untuk saat ini baru PDF yang didukung. Ekspor dulu ke PDF lalu unggah.`;
  }
  if (!lower.endsWith(".pdf")) return `${file.name}: bukan file PDF.`;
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
