import { defineConfig } from "@playwright/test";

/**
 * Tes end-to-end: `npm run test:e2e`.
 * - Build produksi di port 3210 (E2E_PORT) dengan database PGlite terpisah (.data/e2e-pglite, dihapus tiap run).
 * - LLM diganti server tiruan (scripts/mock-llm.mjs), jadi tidak butuh API key dan hasilnya deterministik.
 * - Browser: Microsoft Edge bawaan Windows (tanpa mengunduh browser Playwright). Ganti `channel` kalau perlu.
 */
const PORT = Number(process.env.E2E_PORT ?? 3210);

export default defineConfig({
  testDir: "./e2e",
  timeout: 90_000,
  expect: { timeout: 15_000 },
  fullyParallel: false,
  workers: 1,
  reporter: [["list"]],
  use: {
    baseURL: `http://localhost:${PORT}`,
    channel: process.env.PW_CHANNEL ?? "msedge",
    trace: "retain-on-failure",
    viewport: { width: 1440, height: 900 },
  },
  webServer: [
    {
      command: "node scripts/mock-llm.mjs",
      port: 4010,
      reuseExistingServer: true,
    },
    {
      command: `npm run build && npx next start -p ${PORT}`,
      url: `http://localhost:${PORT}/login`,
      timeout: 240_000,
      reuseExistingServer: false,
      env: {
        PGLITE_DIR: ".data/e2e-pglite",
        DATABASE_URL: "",
        OPENROUTER_API_KEY: "mock-e2e",
        OPENROUTER_BASE_URL: "http://localhost:4010",
        BETTER_AUTH_URL: `http://localhost:${PORT}`,
        EMBEDDING_PROVIDER: "",
      },
    },
  ],
});
