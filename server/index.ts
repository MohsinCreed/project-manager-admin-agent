import Fastify from "fastify";
import { registerCrud, HttpError } from "./crud.ts";
import { resources } from "./resources.ts";
import { registerUploads } from "./uploads.ts";
import { registerMeetings } from "./meetings.ts";
import { registerCapabilitySync } from "./capability-sync.ts";
import { readRecentLogs } from "./ai-log.ts";

const app = Fastify({ logger: true });

// Health check.
app.get("/api/health", async () => ({ status: "ok" }));

// Register full CRUD for every model.
for (const cfg of resources) registerCrud(app, cfg);

// Transcript file upload + download.
await registerUploads(app);

// Transcript processing (AI summary + requirement extraction).
registerMeetings(app);

// Capability embedding backfill endpoint.
registerCapabilitySync(app);

// AI processing log viewer.
app.get("/api/logs/ai", async (req) => {
  const { limit } = req.query as { limit?: string };
  return readRecentLogs(Math.min(parseInt(limit ?? "100", 10), 500));
});

// Map our HttpErrors and Prisma errors to clean JSON responses.
app.setErrorHandler((err, _req, reply) => {
  if (err instanceof HttpError) {
    return reply.code(err.statusCode).send({ error: err.message });
  }
  const e = err as { code?: string; statusCode?: number; message?: string };
  if (typeof e.code === "string" && e.code.startsWith("P")) {
    // Prisma known request errors.
    if (e.code === "P2025") return reply.code(404).send({ error: "Record not found" });
    if (e.code === "P2002") return reply.code(409).send({ error: "Unique constraint violation" });
    if (e.code === "P2003")
      return reply.code(400).send({ error: "Related record does not exist (foreign key)" });
    return reply.code(400).send({ error: e.message ?? "Bad request" });
  }
  if (e.statusCode === 400) {
    return reply.code(400).send({ error: e.message ?? "Bad request" });
  }
  app.log.error(err);
  return reply.code(500).send({ error: "Internal server error" });
});

// 127.0.0.1 (not localhost): localhost resolves to IPv6 here.
const PORT = 3001;
app
  .listen({ host: "127.0.0.1", port: PORT })
  .then(() => app.log.info(`API listening on http://127.0.0.1:${PORT}`))
  .catch((err) => {
    app.log.error(err);
    process.exit(1);
  });
