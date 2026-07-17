// Independent transcript processing endpoints — each can be triggered
// separately from the UI so operators can re-run individual steps.
//   POST /api/meetings/:id/process/summary                        → extracts and saves meeting summary
//   POST /api/meetings/:id/process/requirements/extract           → extracts requirements
//   POST /api/meetings/:id/process/requirements/match-usecases    → matches items to a use case
//   POST /api/meetings/:id/process/requirements/match-capabilities → matches items to a capability
//   POST /api/meetings/:id/process/business-processes             → updates the business-process doc
import { readFile } from "node:fs/promises";
import type { FastifyInstance } from "fastify";
import { prisma } from "./db.ts";
import { HttpError } from "./crud.ts";
import { resolveInsideUploads } from "./uploads.ts";
import {
  extractSummary,
  extractRequirements,
  matchUseCases,
  matchCapabilities,
  extractBusinessProcesses,
  formatSummary,
  type MatchRequirement,
} from "./ai.ts";
import { appendLog, completedStepsForMeeting, type AiLogEntry } from "./ai-log.ts";

// Formats the display string stored on Item.matchedUseCase, e.g. "UC1 - Pre-Checks".
function formatUseCaseLabel(u: { useCaseNumber: string | null; name: string }): string {
  return u.useCaseNumber ? `${u.useCaseNumber} - ${u.name}` : u.name;
}

function logBase(meetingId: string, step: AiLogEntry["step"]): Pick<AiLogEntry, "meetingId" | "step" | "provider" | "model"> {
  return {
    meetingId,
    step,
    provider: process.env.AI_PROVIDER ?? "claude",
    model: process.env.AI_PROVIDER === "ollama"
      ? (process.env.OLLAMA_MODEL ?? "unknown")
      : "claude-sonnet-4-6",
  };
}

async function loadMeetingAndTranscript(id: string) {
  const meeting = await prisma.meeting.findUnique({ where: { id } });
  if (!meeting) throw new HttpError(404, "Meeting not found");
  if (!meeting.transcriptPath) throw new HttpError(400, "No transcript uploaded");
  const abs = resolveInsideUploads(meeting.transcriptPath);
  let transcript: string;
  try {
    transcript = await readFile(abs, "utf8");
  } catch {
    throw new HttpError(400, "Transcript file could not be read");
  }
  if (!transcript.trim()) throw new HttpError(400, "Transcript file is empty");
  return { meeting, transcript };
}

export function registerMeetings(app: FastifyInstance) {
  // ── Processing status (per-meeting, from the AI log) ───────────────────────
  // Returns the steps that have completed successfully for this meeting so the
  // UI can show a persisted, transcript-specific "done" state.
  app.get("/api/meetings/:id/processing-status", async (req) => {
    const { id } = req.params as { id: string };
    return { steps: completedStepsForMeeting(id) };
  });

  // ── Summary ──────────────────────────────────────────────────────────────
  app.post("/api/meetings/:id/process/summary", async (req) => {
    const { id } = req.params as { id: string };
    const { meeting, transcript } = await loadMeetingAndTranscript(id);
    const t0 = Date.now();
    try {
      const result = await extractSummary(transcript, meeting.attendees, { sessionId: id, userId: meeting.customerId });
      const summary = formatSummary(result);
      await prisma.meeting.update({ where: { id }, data: { summary } });
      appendLog({ ...logBase(id, "summary"), timestamp: new Date().toISOString(), success: true, durationMs: Date.now() - t0 });
      return { summary };
    } catch (err: any) {
      appendLog({ ...logBase(id, "summary"), timestamp: new Date().toISOString(), success: false, durationMs: Date.now() - t0, error: err?.message });
      throw err;
    }
  });

  // ── Requirements · Step 1: extract ─────────────────────────────────────────
  app.post("/api/meetings/:id/process/requirements/extract", async (req) => {
    const { id } = req.params as { id: string };
    const { meeting, transcript } = await loadMeetingAndTranscript(id);
    const t0 = Date.now();
    try {
      const result = await extractRequirements(transcript, meeting.attendees, { sessionId: id, userId: meeting.customerId });

      // Extraction is purely additive: it appends the newly-extracted items and
      // never deletes prior ones (transcript-sourced or hand-added). Re-running
      // therefore accumulates; duplicates are pruned manually via the UI's
      // multi-select delete.
      await prisma.$transaction(
        result.requirements.map((r) =>
          prisma.item.create({
            data: {
              meetingId: id,
              customerId: meeting.customerId,
              type: r.type,
              name: r.name,
              rawText: r.sourceText,
              interpretedText: r.description,
              classification: r.classification,
              status: "open",
              priority: r.priority,
              confidence: r.confidence,
              matchedUseCase: null,
              matchedCapability: null,
              meta: { source: "transcript" },
            },
          }),
        ),
      );

      appendLog({ ...logBase(id, "requirements"), timestamp: new Date().toISOString(), success: true, durationMs: Date.now() - t0, itemCount: result.requirements.length });
      return { itemsCreated: result.requirements.length };
    } catch (err: any) {
      appendLog({ ...logBase(id, "requirements"), timestamp: new Date().toISOString(), success: false, durationMs: Date.now() - t0, error: err?.message });
      throw err;
    }
  });

  // ── Requirements · Step 2: match use cases ─────────────────────────────────
  app.post("/api/meetings/:id/process/requirements/match-usecases", async (req) => {
    const { id } = req.params as { id: string };
    const meeting = await prisma.meeting.findUnique({ where: { id } });
    if (!meeting) throw new HttpError(404, "Meeting not found");
    const t0 = Date.now();
    try {
      const items = await prisma.item.findMany({
        where: { meetingId: id, meta: { path: ["source"], equals: "transcript" } },
      });
      const useCases = await prisma.useCase.findMany({
        select: { id: true, useCaseNumber: true, name: true, summary: true },
      });
      if (items.length === 0 || useCases.length === 0) {
        appendLog({ ...logBase(id, "match-usecases"), timestamp: new Date().toISOString(), success: true, durationMs: Date.now() - t0, itemCount: 0 });
        return { itemsUpdated: 0 };
      }

      const requirements: MatchRequirement[] = items.map((it) => ({
        id: it.id,
        name: it.name,
        rawText: it.rawText,
        interpretedText: it.interpretedText,
      }));
      const { matches } = await matchUseCases(useCases, requirements, { sessionId: id, userId: meeting.customerId });

      const itemIds = new Set(items.map((it) => it.id));
      const ucById = new Map(useCases.map((u) => [u.id, u]));
      // updateMany (not update) so a match referencing an item that was
      // deleted/recreated during the LLM call reports count 0 instead of
      // throwing P2025. The where-clause re-scopes to this meeting's transcript
      // items, so a hallucinated id can never touch an unrelated row.
      const updates = matches
        .filter((m) => itemIds.has(m.itemId))
        .map((m) => {
          const uc = m.useCaseId ? ucById.get(m.useCaseId) : undefined;
          return prisma.item.updateMany({
            where: { id: m.itemId, meetingId: id, meta: { path: ["source"], equals: "transcript" } },
            data: { matchedUseCase: uc ? formatUseCaseLabel(uc) : null },
          });
        });
      const results = await prisma.$transaction(updates);
      const itemsUpdated = results.reduce((n, r) => n + r.count, 0);

      appendLog({ ...logBase(id, "match-usecases"), timestamp: new Date().toISOString(), success: true, durationMs: Date.now() - t0, itemCount: itemsUpdated });
      return { itemsUpdated };
    } catch (err: any) {
      appendLog({ ...logBase(id, "match-usecases"), timestamp: new Date().toISOString(), success: false, durationMs: Date.now() - t0, error: err?.message });
      throw err;
    }
  });

  // ── Requirements · Step 3: match capabilities ──────────────────────────────
  app.post("/api/meetings/:id/process/requirements/match-capabilities", async (req) => {
    const { id } = req.params as { id: string };
    const meeting = await prisma.meeting.findUnique({ where: { id } });
    if (!meeting) throw new HttpError(404, "Meeting not found");
    const t0 = Date.now();
    try {
      const items = await prisma.item.findMany({
        where: {
          meetingId: id,
          meta: { path: ["source"], equals: "transcript" },
          matchedUseCase: { not: null },
        },
      });
      if (items.length === 0) {
        appendLog({ ...logBase(id, "match-capabilities"), timestamp: new Date().toISOString(), success: true, durationMs: Date.now() - t0, itemCount: 0 });
        return { itemsUpdated: 0 };
      }

      // Map the stored display string back to its use case's capabilities doc.
      const useCases = await prisma.useCase.findMany({
        select: { useCaseNumber: true, name: true, capabilitiesDoc: true },
      });
      const docByLabel = new Map(
        useCases.map((u) => [formatUseCaseLabel(u), u.capabilitiesDoc ?? ""]),
      );

      // Group items by their matched use case label.
      const groups = new Map<string, typeof items>();
      for (const it of items) {
        const label = it.matchedUseCase as string;
        const bucket = groups.get(label);
        if (bucket) bucket.push(it);
        else groups.set(label, [it]);
      }

      // updateMany (not update) so a match referencing an item that was
      // deleted/recreated during the LLM call reports count 0 instead of
      // throwing P2025. The where-clause re-scopes to this meeting's transcript
      // items, so a hallucinated id can never touch an unrelated row.
      const updates: ReturnType<typeof prisma.item.updateMany>[] = [];
      for (const [label, groupItems] of groups) {
        const doc = docByLabel.get(label);
        if (!doc || !doc.trim()) continue; // no capabilities doc → nothing to match against
        const requirements: MatchRequirement[] = groupItems.map((it) => ({
          id: it.id,
          name: it.name,
          rawText: it.rawText,
          interpretedText: it.interpretedText,
        }));
        const { matches } = await matchCapabilities(doc, requirements, { sessionId: id, userId: meeting.customerId });
        const groupIds = new Set(groupItems.map((it) => it.id));
        for (const m of matches) {
          if (!groupIds.has(m.itemId)) continue;
          updates.push(
            prisma.item.updateMany({
              where: { id: m.itemId, meetingId: id, meta: { path: ["source"], equals: "transcript" } },
              data: { matchedCapability: m.capabilityName ?? null },
            }),
          );
        }
      }
      const results = await prisma.$transaction(updates);
      const itemsUpdated = results.reduce((n, r) => n + r.count, 0);

      appendLog({ ...logBase(id, "match-capabilities"), timestamp: new Date().toISOString(), success: true, durationMs: Date.now() - t0, itemCount: itemsUpdated });
      return { itemsUpdated };
    } catch (err: any) {
      appendLog({ ...logBase(id, "match-capabilities"), timestamp: new Date().toISOString(), success: false, durationMs: Date.now() - t0, error: err?.message });
      throw err;
    }
  });

  // ── Business processes ───────────────────────────────────────────────────
  app.post("/api/meetings/:id/process/business-processes", async (req) => {
    const { id } = req.params as { id: string };
    const { meeting, transcript } = await loadMeetingAndTranscript(id);
    const t0 = Date.now();
    try {
      const customer = await prisma.customer.findUnique({
        where: { id: meeting.customerId },
        select: { businessProcessDoc: true },
      });
      const existingDoc = customer?.businessProcessDoc ?? "";
      const newDoc = await extractBusinessProcesses(transcript, existingDoc, meeting.attendees, { sessionId: id, userId: meeting.customerId });
      await prisma.customer.update({
        where: { id: meeting.customerId },
        data: { businessProcessDoc: newDoc },
      });
      appendLog({ ...logBase(id, "business-processes"), timestamp: new Date().toISOString(), success: true, durationMs: Date.now() - t0 });
      return { updated: true };
    } catch (err: any) {
      appendLog({ ...logBase(id, "business-processes"), timestamp: new Date().toISOString(), success: false, durationMs: Date.now() - t0, error: err?.message });
      throw err;
    }
  });
}
