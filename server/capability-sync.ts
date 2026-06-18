// Embedding generation lifecycle for capabilities.
// syncCapabilityEmbedding is called fire-and-forget after every capability
// create/update. backfillEmbeddings handles the one-time population of
// existing rows. Both are idempotent.
import type { FastifyInstance } from "fastify";
import { prisma } from "./db.ts";
import { generateEmbedding, cosineSimilarity } from "./embeddings.ts";
import { HttpError } from "./crud.ts";

function capabilityText(name: string, description: string, useCaseName?: string): string {
  return useCaseName
    ? `${useCaseName}: ${name}. ${description}`
    : `${name}. ${description}`;
}

/** Generate and persist an embedding for one capability. Fire-and-forget safe. */
export async function syncCapabilityEmbedding(id: string): Promise<void> {
  const cap = await prisma.capability.findUnique({
    where: { id },
    include: { useCase: true },
  });
  if (!cap) return;
  const text = capabilityText(cap.name, cap.description, cap.useCase?.name);
  const embedding = await generateEmbedding(text);
  await prisma.capability.update({ where: { id }, data: { embedding } });
}

/** Populate embeddings for capabilities. Pass force=true to re-embed all, not just missing ones. */
async function backfillEmbeddings(force = false): Promise<{ updated: number }> {
  const caps = await prisma.capability.findMany({
    where: force ? undefined : { embedding: { equals: [] } },
    include: { useCase: true },
  });
  let updated = 0;
  // Batch of 10 to avoid hammering the local model.
  for (let i = 0; i < caps.length; i += 10) {
    const batch = caps.slice(i, i + 10);
    await Promise.all(
      batch.map(async (cap) => {
        const text = capabilityText(cap.name, cap.description, cap.useCase?.name);
        const embedding = await generateEmbedding(text);
        await prisma.capability.update({ where: { id: cap.id }, data: { embedding } });
        updated++;
      }),
    );
  }
  return { updated };
}

export function registerCapabilitySync(app: FastifyInstance) {
  app.post("/api/capabilities/backfill-embeddings", async (req) => {
    const force = (req.query as any).force === "true";
    const result = await backfillEmbeddings(force);
    return { message: `Embeddings generated for ${result.updated} capabilities.`, ...result };
  });

  app.post("/api/embeddings/search", async (req) => {
    const { text, topK = 20 } = req.body as { text: string; topK?: number };
    if (!text?.trim()) throw new HttpError(400, "text is required");

    const caps = await prisma.capability.findMany({
      include: { useCase: true },
      orderBy: { name: "asc" },
    });

    const queryVec = await generateEmbedding(text.trim());
    const scored = caps.map((c) => ({
      id: c.id,
      name: c.name,
      description: c.description,
      useCaseName: (c as any).useCase?.name as string | undefined,
      hasEmbedding: (c.embedding as number[]).length > 0,
      score: cosineSimilarity(queryVec, c.embedding as number[]),
    }));
    scored.sort((a, b) => b.score - a.score);
    return scored.slice(0, topK);
  });
}
