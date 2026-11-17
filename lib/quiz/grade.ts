/**
 * Penilaian jawaban isian singkat tanpa LLM:
 *  - "correct": sama persis (setelah dinormalkan), angka sama, atau semua kata kunci jawaban ada
 *  - "unsure": tidak cocok otomatis → mahasiswa menilai sendiri dengan melihat kunci
 * Sengaja tidak pernah langsung "salah": lebih baik bertanya daripada menyalahkan jawaban benar.
 */
export type ShortGrade = "correct" | "unsure";

const norm = (s: string) =>
  s
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^\p{L}\p{N}\s.,-]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();

const FILLER = new Set(["yang", "adalah", "ialah", "itu", "dan", "atau", "di", "ke", "dari", "the", "a", "an", "of"]);

export function gradeShort(given: string, answer: string): ShortGrade {
  const g = norm(given);
  const a = norm(answer);
  if (!g) return "unsure";
  if (g === a) return "correct";

  const num = (s: string) => {
    const m = s.replace(",", ".").match(/^-?\d+(\.\d+)?$/);
    return m ? Number(m[0]) : null;
  };
  const gn = num(g);
  const an = num(a);
  if (gn !== null && an !== null) return gn === an ? "correct" : "unsure";

  const words = (s: string) => s.split(" ").filter((w) => w && !FILLER.has(w));
  const key = words(a);
  const givenWords = new Set(words(g));
  if (key.length > 0 && key.length <= 6 && key.every((w) => givenWords.has(w))) return "correct";
  return "unsure";
}
