import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "StudyMate — Ruang Belajar Mahasiswa",
    short_name: "StudyMate",
    description: "Unggah materi kuliah, tanya jawab bersitasi halaman, ringkasan, kuis, dan flashcard.",
    start_url: "/app",
    display: "standalone",
    background_color: "#f8fafc",
    theme_color: "#2563eb",
    icons: [
      {
        src: "/favicon.ico",
        sizes: "any",
        type: "image/x-icon",
      },
    ],
  };
}
