// Transcript processing endpoint. Loads a meeting's uploaded transcript, sends
// it to the configured AI provider, stores the structured summary on the
// meeting, and (re)creates requirement Items from the extracted requirements.
import { readFile } from "node:fs/promises";
import type { FastifyInstance } from "fastify";
import { prisma } from "./db.ts";
import { HttpError } from "./crud.ts";
import { resolveInsideUploads } from "./uploads.ts";
import { processTranscript, formatSummary } from "./ai.ts";

export function registerMeetings(app: FastifyInstance) {
  app.post("/api/meetings/:id/process", async (req) => {
    const { id } = req.params as { id: string };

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

    const result = await processTranscript({
      transcript,
      attendees: meeting.attendees,
    });
    const summary = formatSummary(result);

    // Replace only AI-generated items (tagged meta.source = "transcript"), then
    // store the summary and recreate items fresh — all in one transaction.
    await prisma.$transaction([
      prisma.item.deleteMany({
        where: { meetingId: id, meta: { path: ["source"], equals: "transcript" } },
      }),
      prisma.meeting.update({ where: { id }, data: { summary } }),
      ...result.requirements.map((r) =>
        prisma.item.create({
          data: {
            meetingId: id,
            customerId: meeting.customerId,
            type: r.type,
            rawText: r.description,
            classification: "standard",
            status: "open",
            priority: "medium",
            meta: { source: "transcript" },
          },
        }),
      ),
    ]);

    return { summary, itemsCreated: result.requirements.length };
  });
}
