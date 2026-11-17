import "server-only";
import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import path from "node:path";

/**
 * Penyimpanan file materi. Saat ini driver lokal (.data/uploads).
 * Antarmuka sengaja kecil supaya bisa diganti driver S3/R2/Supabase Storage tanpa mengubah pemanggil.
 */
export type Storage = {
  put(key: string, data: Uint8Array): Promise<void>;
  get(key: string): Promise<Uint8Array>;
  remove(key: string): Promise<void>;
};

const root = path.join(process.cwd(), ".data", "uploads");

function resolveKey(key: string) {
  // Kunci dibuat server (userId/docId.pdf), tapi tetap tolak path traversal.
  const full = path.resolve(root, key);
  if (!full.startsWith(root + path.sep)) throw new Error(`Kunci storage tidak valid: ${key}`);
  return full;
}

const localStorage: Storage = {
  async put(key, data) {
    const full = resolveKey(key);
    await mkdir(path.dirname(full), { recursive: true });
    await writeFile(full, data);
  },
  async get(key) {
    return new Uint8Array(await readFile(resolveKey(key)));
  },
  async remove(key) {
    await rm(resolveKey(key), { force: true });
  },
};

export const storage: Storage = localStorage;
