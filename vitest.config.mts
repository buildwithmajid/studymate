import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

const root = fileURLToPath(new URL(".", import.meta.url));

export default defineConfig(({ mode }) => ({
  resolve: {
    alias: [
      { find: /^@\//, replacement: root },
      // Modul "server-only" melempar error di luar React Server Components; di tes tidak relevan.
      { find: /^server-only$/, replacement: `${root}test/server-only-stub.ts` },
    ],
  },
  test: {
    // `npm run eval` (mode eval) menjalankan evaluasi retrieval; `npm test` menjalankan tes unit.
    include: mode === "eval" ? ["eval/**/*.eval.ts"] : ["lib/**/*.test.ts"],
    environment: "node",
  },
}));
