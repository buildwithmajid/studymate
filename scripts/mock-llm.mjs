// Server tiruan OpenAI-compatible untuk menguji StudyMate tanpa API sungguhan.
// Dipakai tes Playwright (playwright.config.ts) dan bisa dijalankan manual:
//   node scripts/mock-llm.mjs   lalu   OPENROUTER_BASE_URL=http://localhost:4010 OPENROUTER_API_KEY=mock npm run dev
import http from "node:http";

const answer = [
  "Graf terhubung punya **sirkuit Euler** jika setiap simpulnya berderajat genap [S",
  "1]. Kalau tepat dua simpul berderajat ganjil, yang ada hanya lintasan Euler [S2, S9].\n\n",
  "- Hitung derajat tiap simpul dulu.\n- Lalu periksa paritasnya.",
];
const notFound = ["Aku tidak menemukan ini di materi kamu."];
const general = ["Secara umum, graf berarah adalah graf yang setiap sisinya punya arah."];
const summary = [
  "Bab ini membahas dasar teori graf, dari definisi sampai algoritma lintasan terpendek.\n\n",
  "**Graf dan keterhubungan**\n- Graf terdiri dari simpul dan sisi [hlm. 1].\n- Graf terhubung jika setiap pasang simpul punya lintasan [h",
  "lm. 4].\n\n**Euler**\n- Sirkuit Euler butuh semua simpul berderajat genap [hlm. 6].\n- Rujukan salah dibuang [hlm. 999].\n\n",
  "**Pohon**\n- Pohon dengan n simpul punya n - 1 sisi [hlm. 9].",
];

function quiz(count) {
  const questions = [];
  for (let i = 0; i < count; i++) {
    questions.push(
      i % 4 === 3
        ? { type: "short", prompt: `Soal isian ${i + 1}: algoritma apa untuk lintasan terpendek dari satu sumber?`, options: [], answerIndex: null, answer: "Dijkstra", explanation: "Algoritma Dijkstra mencari lintasan terpendek dari satu simpul sumber.", source: 1 }
        : { type: "mcq", prompt: `Soal ${i + 1}: kapan graf terhubung memiliki sirkuit Euler?`, options: ["Semua simpul berderajat genap", "Tepat dua simpul ganjil", "Graf planar", `Graf bipartit ${i}`], answerIndex: 0, answer: "x", explanation: "Sirkuit Euler ada jika dan hanya jika setiap simpul berderajat genap.", source: 1 + (i % 3) },
    );
  }
  // Satu soal sengaja tidak valid: sumber tidak ada.
  questions.push({ type: "mcq", prompt: "Soal tidak valid dengan sumber yang tidak ada?", options: ["a", "b", "c", "d"], answerIndex: 1, answer: "b", explanation: "Tidak boleh tersimpan.", source: 99 });
  return { questions };
}

const send = (res, body) => {
  res.writeHead(200, { "Content-Type": "application/json" });
  res.end(JSON.stringify(body));
};

http
  .createServer((req, res) => {
    let raw = "";
    req.on("data", (d) => (raw += d));
    req.on("end", async () => {
      const body = JSON.parse(raw || "{}");
      const last = body.messages?.at(-1)?.content ?? "";
      const system = body.messages?.[0]?.content ?? "";
      
      const msg = (content) => ({ id: "x", object: "chat.completion", created: 0, model: body.model, choices: [{ index: 0, finish_reason: "stop", message: { role: "assistant", content } }] });

      if (body.response_format?.type === "json_schema") {
        const count = Number(last.match(/Buat (\d+) soal/)?.[1] ?? 5);
        return send(res, msg(JSON.stringify(quiz(count))));
      }
      if (!body.stream) return send(res, msg(last.split("Pertanyaan terakhir: ").at(-1)));

      const parts = system.includes("ringkasan materi")
        ? summary
        : system.includes("pengetahuan umum")
          ? general
          : /berarah/i.test(last)
            ? notFound
            : answer;
      res.writeHead(200, { "Content-Type": "text/event-stream" });
      for (const p of parts) {
        res.write(`data: ${JSON.stringify({ id: "x", object: "chat.completion.chunk", created: 0, model: body.model, choices: [{ index: 0, delta: { content: p }, finish_reason: null }] })}\n\n`);
        await new Promise((r) => setTimeout(r, 120));
      }
      res.write(`data: ${JSON.stringify({ id: "x", object: "chat.completion.chunk", created: 0, model: body.model, choices: [{ index: 0, delta: {}, finish_reason: "stop" }] })}\n\n`);
      res.end("data: [DONE]\n\n");
    });
  })
  .listen(Number(process.env.MOCK_LLM_PORT ?? 4010), () => console.log("mock llm on 4010"));
