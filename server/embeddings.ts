// Local embedding generation and cosine similarity for capability matching.
// Uses @xenova/transformers (all-MiniLM-L6-v2, 384 dims) — no API key needed.
// Model is downloaded once from HuggingFace on first use (~25MB) and cached.
type Pipeline = (text: string, opts?: Record<string, unknown>) => Promise<{ data: Float32Array }>;

export interface CapabilityHint {
  id: string;
  name: string;
  description: string;
  useCaseName?: string;
}

let _pipeline: Pipeline | null = null;

async function getPipeline(): Promise<Pipeline> {
  if (_pipeline) return _pipeline;
  // Dynamic import so the module loads lazily and doesn't block server startup.
  const { pipeline, env } = await import("@xenova/transformers");
  // Keep the downloaded model in the local cache, not the package directory.
  env.cacheDir = "./.cache/transformers";
  _pipeline = (await pipeline("feature-extraction", "Xenova/all-MiniLM-L6-v2")) as unknown as Pipeline;
  return _pipeline!;
}

/** Mean-pool the token embeddings returned by the model into a single vector. */
function meanPool(data: Float32Array, dims: number): number[] {
  const numTokens = data.length / dims;
  const result = new Array<number>(dims).fill(0);
  for (let t = 0; t < numTokens; t++) {
    for (let d = 0; d < dims; d++) {
      result[d] += data[t * dims + d];
    }
  }
  return result.map((v) => v / numTokens);
}

/** Generate a 384-dimensional embedding for the given text. */
export async function generateEmbedding(text: string): Promise<number[]> {
  const pipe = await getPipeline();
  const output = await pipe(text, { pooling: "mean", normalize: true });
  // When pooling is applied by the pipeline the output is already a flat vector.
  // If not (depends on model/version), we fall back to manual mean-pooling.
  const data = output.data;
  if (data.length === 384) return Array.from(data);
  return meanPool(data, 384);
}

/** Cosine similarity between two vectors. Returns 0 if either is empty. */
export function cosineSimilarity(a: number[], b: number[]): number {
  if (!a.length || !b.length || a.length !== b.length) return 0;
  let dot = 0, magA = 0, magB = 0;
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i];
    magA += a[i] * a[i];
    magB += b[i] * b[i];
  }
  const denom = Math.sqrt(magA) * Math.sqrt(magB);
  return denom === 0 ? 0 : dot / denom;
}

export interface CapabilityWithEmbedding extends CapabilityHint {
  embedding: number[];
}

/**
 * Embed a requirement's text, score all capabilities, return the top-N
 * as CapabilityHint objects ordered by similarity descending.
 * Capabilities with empty embeddings score 0 and appear at the bottom.
 */
export async function findTopCapabilities(
  queryText: string,
  capabilities: CapabilityWithEmbedding[],
  topN: number,
): Promise<CapabilityHint[]> {
  if (!capabilities.length) return [];
  const queryVec = await generateEmbedding(queryText);
  const scored = capabilities.map((c) => ({
    hint: { id: c.id, name: c.name, description: c.description, useCaseName: c.useCaseName },
    score: cosineSimilarity(queryVec, c.embedding),
  }));
  scored.sort((a, b) => b.score - a.score);
  return scored.slice(0, topN).map((s) => s.hint);
}

/**
 * Find the single best-matching capability for a requirement text.
 * Returns the capability ID if similarity >= minScore, otherwise null.
 */
export async function findBestCapability(
  queryText: string,
  capabilities: CapabilityWithEmbedding[],
  minScore: number,
): Promise<string | null> {
  if (!capabilities.length) return null;
  const queryVec = await generateEmbedding(queryText);
  let bestId: string | null = null;
  let bestScore = -1;
  for (const c of capabilities) {
    const score = cosineSimilarity(queryVec, c.embedding);
    if (score > bestScore) { bestScore = score; bestId = c.id; }
  }
  return bestScore >= minScore ? bestId : null;
}
