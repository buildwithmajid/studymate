import { describe, expect, it } from "vitest";
import { gradeShort } from "./grade";
import { validateQuestions } from "./validate";

const mcq = (over: Record<string, unknown> = {}) => ({
  type: "mcq",
  prompt: "Kapan graf terhubung memiliki sirkuit Euler?",
  options: ["Semua simpul berderajat genap", "Tepat dua simpul ganjil", "Graf planar", "Graf bipartit"],
  answerIndex: 0,
  answer: "apa saja",
  explanation: "Sirkuit Euler ada jika setiap simpul berderajat genap.",
  source: 1,
  ...over,
});

describe("validateQuestions", () => {
  it("menerima soal valid dan menyamakan answer dengan opsi benar", () => {
    const { valid, problems } = validateQuestions({ questions: [mcq()] }, { type: "mcq", sourceCount: 3 });
    expect(problems).toEqual([]);
    expect(valid[0]!.answer).toBe("Semua simpul berderajat genap");
  });

  it("membuang soal dengan sumber tidak ada, opsi salah, indeks salah, kembar, duplikat", () => {
    const { valid, problems } = validateQuestions(
      {
        questions: [
          mcq({ source: 9 }),
          mcq({ prompt: "Soal dengan tiga opsi saja?", options: ["a", "b", "c"] }),
          mcq({ prompt: "Soal dengan indeks jawaban di luar?", answerIndex: 4 }),
          mcq({ prompt: "Soal dengan opsi kembar di dalamnya?", options: ["a", "A", "b", "c"] }),
          mcq(),
          mcq(),
          { type: "mcq", prompt: "pendek" },
        ],
      },
      { type: "mixed", sourceCount: 3 },
    );
    expect(valid).toHaveLength(1);
    expect(problems).toHaveLength(6);
  });

  it("menolak jenis soal yang tidak diminta dan merapikan isian", () => {
    const short = { ...mcq(), type: "short", options: ["x"], answerIndex: 2, answer: "derajat genap" };
    expect(validateQuestions({ questions: [short] }, { type: "mcq", sourceCount: 1 }).valid).toHaveLength(0);
    const { valid } = validateQuestions({ questions: [short] }, { type: "short", sourceCount: 1 });
    expect(valid[0]).toMatchObject({ options: [], answerIndex: null, answer: "derajat genap" });
  });

  it("menolak JSON yang bukan bentuk kuis", () => {
    expect(validateQuestions("bukan kuis", { type: "mcq", sourceCount: 1 }).valid).toEqual([]);
  });
});

describe("gradeShort", () => {
  it("menilai benar untuk jawaban setara", () => {
    expect(gradeShort("N - 1", "n - 1")).toBe("correct");
    expect(gradeShort("2", "2")).toBe("correct");
    expect(gradeShort("2,0", "2")).toBe("correct");
    expect(gradeShort("yaitu derajat genap semua", "derajat genap")).toBe("correct");
    expect(gradeShort("Algoritma Dijkstra", "Dijkstra")).toBe("correct");
  });

  it("tidak pernah langsung menyalahkan; ragu → minta penilaian sendiri", () => {
    expect(gradeShort("pohon merentang", "spanning tree")).toBe("unsure");
    expect(gradeShort("", "Dijkstra")).toBe("unsure");
    expect(gradeShort("3", "2")).toBe("unsure");
  });
});
