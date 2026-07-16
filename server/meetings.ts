// Three independent transcript processing endpoints — each can be triggered
// separately from the UI so operators can re-run individual steps.
//   POST /api/meetings/:id/process/summary           → extracts and saves meeting summary
//   POST /api/meetings/:id/process/requirements      → extracts requirements
//   POST /api/meetings/:id/process/business-processes → creates/updates BusinessProcess records
import { readFile } from "node:fs/promises";
import type { FastifyInstance } from "fastify";
import { prisma } from "./db.ts";
import { HttpError } from "./crud.ts";
import { resolveInsideUploads } from "./uploads.ts";
import {
  extractSummary,
  extractRequirements,
  extractBusinessProcesses,
  formatSummary,
} from "./ai.ts";
import { appendLog, type AiLogEntry } from "./ai-log.ts";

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

  // ── Requirements ─────────────────────────────────────────────────────────
  app.post("/api/meetings/:id/process/requirements", async (req) => {
    const { id } = req.params as { id: string };
    const { meeting, transcript } = await loadMeetingAndTranscript(id);
    const t0 = Date.now();
    try {
      const result = await extractRequirements(transcript, meeting.attendees, { sessionId: id, userId: meeting.customerId });

      await prisma.$transaction([
        prisma.item.deleteMany({
          where: { meetingId: id, meta: { path: ["source"], equals: "transcript" } },
        }),
        ...result.requirements.map((r) =>
          prisma.item.create({
            data: {
              meetingId: id,
              customerId: meeting.customerId,
              type: r.type,
              name: r.name,
              rawText: r.sourceText,
              interpretedText: r.description,
              classification: "standard",
              status: "open",
              priority: "medium",
              meta: { source: "transcript" },
            },
          }),
        ),
      ]);

      appendLog({ ...logBase(id, "requirements"), timestamp: new Date().toISOString(), success: true, durationMs: Date.now() - t0, itemCount: result.requirements.length });
      return {
        itemsCreated: result.requirements.length,
      };
    } catch (err: any) {
      appendLog({ ...logBase(id, "requirements"), timestamp: new Date().toISOString(), success: false, durationMs: Date.now() - t0, error: err?.message });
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
