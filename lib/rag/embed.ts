import "server-only";
import { EMBEDDING_DIM } from "@/lib/db/schema";

/**
 * Provider embedding, dipilih lewat env:
 *   EMBEDDING_PROVIDER=voyage  + VOYAGE_API_KEY   (default model voyage-3.5)
 *   EMBEDDING_PROVIDER=openai  + OPENAI_API_KEY   (default model text-embedding-3-small)
 *   EMBEDDING_MODEL untuk mengganti model.
 * Tanpa key → null: dokumen tetap bisa dicari dengan full-text search.
 */

export type EmbedKind = "document" | "query";

export type Embedder = {
  model: string;
  embed(texts: string[], kind: EmbedKind): Promise<number[][]>;
};

const BATCH = 64;

export function getEmbedder(): Embedder | null {
  const provider = (process.env.EMBEDDING_PROVIDER ?? "").toLowerCase();
  if (provider === "voyage" && process.env.VOYAGE_API_KEY) {
    return voyage(process.env.VOYAGE_API_KEY, process.env.EMBEDDING_MODEL || "voyage-3.5");
  }
  if (provider === "openai" && process.env.OPENAI_API_KEY) {
    return openai(process.env.OPENAI_API_KEY, process.env.EMBEDDING_MODEL || "text-embedding-3-small");
  }
  return null;
}

function voyage(key: string, model: string): Embedder {
  return {
    model,
    embed: (texts, kind) =>
      batched(texts, async (input) => {
        const res = await post("https://api.voyageai.com/v1/embeddings", key, {
          input,
          model,
          input_type: kind,
          output_dimension: EMBEDDING_DIM,
        });
        return (res.data as { embedding: number[]; index: number }[])
          .sort((a, b) => a.index - b.index)
          .map((d) => d.embedding);
      }),
  };
}

function openai(key: string, model: string): Embedder {
  return {
    model,
    embed: (texts) =>
      batched(texts, async (input) => {
        const res = await post("https://api.openai.com/v1/embeddings", key, {
          input,
          model,
          dimensions: EMBEDDING_DIM,
        });
        return (res.data as { embedding: number[]; index: number }[])
          .sort((a, b) => a.index - b.index)
          .map((d) => d.embedding);
      }),
  };
}

async function batched(texts: string[], fn: (batch: string[]) => Promise<number[][]>) {
  const out: number[][] = [];
  for (let i = 0; i < texts.length; i += BATCH) {
    const vectors = await fn(texts.slice(i, i + BATCH));
    for (const v of vectors) {
      if (v.length !== EMBEDDING_DIM) throw new Error(`Dimensi embedding ${v.length}, harus ${EMBEDDING_DIM}`);
    }
    out.push(...vectors);
  }
  return out;
}

/** POST JSON dengan retry + backoff untuk 429/5xx. */
async function post(url: string, key: string, body: unknown, attempt = 0): Promise<Record<string, unknown>> {
  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${key}` },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(60_000),
  });
  if (res.ok) return (await res.json()) as Record<string, unknown>;
  if ((res.status === 429 || res.status >= 500) && attempt < 4) {
    const wait = 500 * 2 ** attempt + Math.random() * 250;
    await new Promise((r) => setTimeout(r, wait));
    return post(url, key, body, attempt + 1);
  }
  const text = await res.text().catch(() => "");
  throw new Error(`Embedding API ${res.status}: ${text.slice(0, 300)}`);
}
