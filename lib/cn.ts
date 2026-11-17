import { clsx, type ClassValue } from "clsx";
import { extendTailwindMerge } from "tailwind-merge";

// tailwind-merge perlu tahu skala teks kustom, kalau tidak `text-body` (ukuran)
// dan `text-ink` (warna) dianggap bentrok dan salah satunya dibuang.
const twMerge = extendTailwindMerge({
  extend: {
    classGroups: {
      "font-size": [{ text: ["meta", "small", "ui", "body", "h3", "h2", "h1"] }],
      shadow: [{ shadow: ["float"] }],
    },
  },
});

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}
