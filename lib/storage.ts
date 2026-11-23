import "server-only";
import { DeleteObjectCommand, GetObjectCommand, PutObjectCommand, S3Client } from "@aws-sdk/client-s3";
import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import path from "node:path";

/**
 * Penyimpanan file materi.
 * - Jika S3_BUCKET + S3_ACCESS_KEY_ID + S3_SECRET_ACCESS_KEY diisi: pakai S3-compatible (Cloudflare R2 / AWS S3 / Supabase Storage).
 * - Jika kosong: pakai penyimpanan lokal (.data/uploads) untuk development.
 */
export type Storage = {
  put(key: string, data: Uint8Array): Promise<void>;
  get(key: string): Promise<Uint8Array>;
  remove(key: string): Promise<void>;
};

const root = path.join(process.cwd(), ".data", "uploads");

function resolveKey(key: string) {
  // Kunci dibuat server (userId/docId.ext), tapi tetap tolak path traversal.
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

function createS3Storage(): Storage | null {
  const bucket = process.env.S3_BUCKET;
  const accessKeyId = process.env.S3_ACCESS_KEY_ID;
  const secretAccessKey = process.env.S3_SECRET_ACCESS_KEY;
  if (!bucket || !accessKeyId || !secretAccessKey) return null;

  const client = new S3Client({
    region: process.env.S3_REGION || "auto",
    endpoint: process.env.S3_ENDPOINT || undefined,
    credentials: { accessKeyId, secretAccessKey },
    forcePathStyle: Boolean(process.env.S3_ENDPOINT),
  });

  return {
    async put(key, data) {
      await client.send(new PutObjectCommand({ Bucket: bucket, Key: key, Body: data }));
    },
    async get(key) {
      const res = await client.send(new GetObjectCommand({ Bucket: bucket, Key: key }));
      if (!res.Body) throw new Error(`Objek kosong di storage: ${key}`);
      return new Uint8Array(await res.Body.transformToByteArray());
    },
    async remove(key) {
      await client.send(new DeleteObjectCommand({ Bucket: bucket, Key: key }));
    },
  };
}

let cached: Storage | null = null;
function getDriver(): Storage {
  if (!cached) cached = createS3Storage() ?? localStorage;
  return cached;
}

export const storage: Storage = {
  put: (key, data) => getDriver().put(key, data),
  get: (key) => getDriver().get(key),
  remove: (key) => getDriver().remove(key),
};
