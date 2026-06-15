// Transcript file upload + download. Decoupled from the meeting record: the
// upload endpoint just saves the file under uploads/<customerId>/ and returns a
// relative path string. The frontend stores that string in the meeting's
// transcriptPath via the normal CRUD save, so it works for both new and
// existing meetings. No schema change involved.
import { createReadStream, createWriteStream } from "node:fs";
import { mkdir, stat, unlink } from "node:fs/promises";
import path from "node:path";
import { pipeline } from "node:stream/promises";
import type { FastifyInstance } from "fastify";
import multipart from "@fastify/multipart";
import { HttpError } from "./crud.ts";

const MAX_FILE_BYTES = 15 * 1024 * 1024; // 15 MB
// Project-root-relative uploads dir (tsx runs with cwd at the project root).
const UPLOADS_ROOT = path.resolve(process.cwd(), "uploads");

/** Strip directory components and any character that isn't filename-safe. */
function sanitizeFilename(name: string): string {
  const base = path.basename(name || "file").replace(/[^\w.\- ]+/g, "_").trim();
  return base || "file";
}

/** Display name = stored basename with the leading "<timestamp>_" stripped. */
function originalNameFromPath(rel: string): string {
  return path.basename(rel).replace(/^\d+_/, "");
}

/** Resolve a client-supplied relative path and ensure it stays inside uploads/. */
export function resolveInsideUploads(rel: string): string {
  const abs = path.resolve(UPLOADS_ROOT, rel.replace(/^uploads[\\/]/, ""));
  const root = UPLOADS_ROOT + path.sep;
  if (abs !== UPLOADS_ROOT && !abs.startsWith(root)) {
    throw new HttpError(400, "Invalid path");
  }
  return abs;
}

export async function registerUploads(app: FastifyInstance) {
  await app.register(multipart, { limits: { fileSize: MAX_FILE_BYTES, files: 1 } });

  // Upload a transcript file for a customer. Returns the saved relative path.
  app.post("/api/uploads/transcript", async (req, reply) => {
    const file = await req.file();
    if (!file) throw new HttpError(400, "No file provided");

    // customerId is sent as a multipart field alongside the file.
    const customerId = (file.fields?.customerId as { value?: string } | undefined)?.value;
    if (!customerId) throw new HttpError(400, "customerId is required");
    // Guard against path traversal via the customerId segment.
    if (customerId.includes("/") || customerId.includes("\\") || customerId.includes("..")) {
      throw new HttpError(400, "Invalid customerId");
    }

    const filename = sanitizeFilename(file.filename);
    const dir = path.join(UPLOADS_ROOT, customerId);
    await mkdir(dir, { recursive: true });

    const stored = `${Date.now()}_${filename}`;
    const absPath = path.join(dir, stored);
    await pipeline(file.file, createWriteStream(absPath));

    // @fastify/multipart flags truncation rather than throwing on oversize;
    // discard the partial file we just wrote before reporting the error.
    if (file.file.truncated) {
      await unlink(absPath).catch(() => {});
      throw new HttpError(413, "File exceeds the 15MB limit");
    }

    const relPath = `uploads/${customerId}/${stored}`;
    reply.code(201);
    return { path: relPath, filename };
  });

  // Serve/download a previously uploaded transcript by its relative path.
  app.get("/api/uploads/transcript/download", async (req, reply) => {
    const rel = (req.query as { path?: string })?.path;
    if (!rel) throw new HttpError(400, "path is required");

    const abs = resolveInsideUploads(rel);
    const info = await stat(abs).catch(() => null);
    if (!info || !info.isFile()) return reply.code(404).send({ error: "File not found" });

    const downloadName = originalNameFromPath(abs);
    reply.header("Content-Disposition", `attachment; filename="${downloadName}"`);
    reply.type("application/octet-stream");
    return reply.send(createReadStream(abs));
  });
}
