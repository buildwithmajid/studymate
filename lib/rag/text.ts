/** Utilitas teks bersama untuk pencarian dan sitasi (Bahasa Indonesia + Inggris). */

const STOPWORDS = new Set(
  (
    "apa apakah bagaimana gimana kenapa mengapa kapan dimana mana siapa berapa yang dan atau di ke dari itu ini " +
    "adalah ialah yaitu yakni dengan untuk pada dalam oleh sebagai juga saja sih kah dong ya tidak bukan jika kalau " +
    "maka agar supaya bisa dapat akan sudah telah sedang masih harus boleh lebih paling sangat jadi tentang terhadap " +
    "jelaskan sebutkan tuliskan beri berikan maksud maksudnya arti artinya beda bedanya perbedaan contoh contohnya " +
    "the a an of to in on for is are was were be by with as at and or what how why when which who that this these those"
  ).split(" "),
);

/** Token kata (huruf/angka), huruf kecil, tanpa kata umum. */
export function keywords(text: string): string[] {
  const words = text.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? [];
  return words.filter((w) => w.length > 1 && !STOPWORDS.has(w));
}

export const normalize = (s: string) => s.toLowerCase().replace(/\s+/g, " ").trim();
