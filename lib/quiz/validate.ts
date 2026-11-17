import { z } from "zod";

/** Bentuk satu soal seperti yang diminta dari model (lihat QUIZ_JSON_SCHEMA). */
export const rawQuestion = z.object({
  type: z.enum(["mcq", "short"]),
  prompt: z.string().trim().min(8).max(500),
  options: z.array(z.string().trim().min(1).max(200)),
  answerIndex: z.number().int().nullable(),
  answer: z.string().trim().min(1).max(200),
  explanation: z.string().trim().min(8).max(800),
  source: z.number().int(),
});

export const rawQuiz = z.object({ questions: z.array(z.unknown()) });

export type RawQuestion = z.infer<typeof rawQuestion>;
export type QuizType = "mcq" | "short" | "mixed";

/** JSON Schema (strict) untuk structured output; padanan `rawQuestion`. */
export const QUIZ_JSON_SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["questions"],
  properties: {
    questions: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["type", "prompt", "options", "answerIndex", "answer", "explanation", "source"],
        properties: {
          type: { type: "string", enum: ["mcq", "short"] },
          prompt: { type: "string" },
          options: { type: "array", items: { type: "string" } },
          answerIndex: { type: ["integer", "null"] },
          answer: { type: "string" },
          explanation: { type: "string" },
          source: { type: "integer" },
        },
      },
    },
  },
} as const;

/**
 * Validasi ketat per soal. Soal yang tidak lolos dibuang (dengan alasan) — tidak pernah disimpan.
 * Aturan di luar skema: pilihan ganda tepat 4 opsi unik dengan answerIndex 0–3 dan `answer` = opsi
 * itu; isian singkat tanpa opsi; nomor sumber harus ada; jenis soal sesuai permintaan; tanpa duplikat.
 */
export function validateQuestions(raw: unknown, opt: { type: QuizType; sourceCount: number }) {
  const valid: RawQuestion[] = [];
  const problems: string[] = [];
  const parsedQuiz = rawQuiz.safeParse(raw);
  if (!parsedQuiz.success) return { valid, problems: ["Format JSON kuis tidak sesuai skema."] };

  const seen = new Set<string>();
  parsedQuiz.data.questions.forEach((item, i) => {
    const n = i + 1;
    const parsed = rawQuestion.safeParse(item);
    if (!parsed.success) return void problems.push(`Soal ${n}: ${parsed.error.issues[0]?.message ?? "tidak valid"}`);
    const q = parsed.data;

    if (opt.type !== "mixed" && q.type !== opt.type) return void problems.push(`Soal ${n}: jenis soal salah.`);
    if (q.source < 1 || q.source > opt.sourceCount) return void problems.push(`Soal ${n}: sumber S${q.source} tidak ada.`);

    if (q.type === "mcq") {
      const opts = q.options.map((o) => o.trim());
      if (opts.length !== 4) return void problems.push(`Soal ${n}: pilihan ganda harus 4 opsi.`);
      if (new Set(opts.map((o) => o.toLowerCase())).size !== 4) return void problems.push(`Soal ${n}: ada opsi kembar.`);
      if (q.answerIndex === null || q.answerIndex < 0 || q.answerIndex > 3) {
        return void problems.push(`Soal ${n}: indeks jawaban tidak valid.`);
      }
      q.options = opts;
      q.answer = opts[q.answerIndex]!;
    } else {
      if (q.options.length > 0) q.options = [];
      q.answerIndex = null;
      if (q.answer.split(/\s+/).length > 12) return void problems.push(`Soal ${n}: jawaban isian terlalu panjang.`);
    }

    const key = q.prompt.toLowerCase().replace(/\s+/g, " ");
    if (seen.has(key)) return void problems.push(`Soal ${n}: duplikat.`);
    seen.add(key);
    valid.push(q);
  });

  return { valid, problems };
}
