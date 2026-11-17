/**
 * Dijalankan sekali saat server Next.js mulai, sebelum melayani request.
 * Kode khusus Node ada di instrumentation-node.ts supaya tidak ikut dibundel untuk Edge (proxy).
 */
export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs") {
    await import("./instrumentation-node");
  }
}
