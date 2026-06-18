import type { FastifyInstance } from "fastify";
import { prisma } from "./db.ts";

/** Thrown for client errors (bad input); mapped to a JSON response by the error handler. */
export class HttpError extends Error {
  statusCode: number;
  constructor(statusCode: number, message: string) {
    super(message);
    this.statusCode = statusCode;
  }
}

export interface ResourceConfig {
  /** URL segment under /api, e.g. "capabilities". */
  path: string;
  /** Prisma model accessor name, e.g. "capability". */
  model: string;
  /** Scalar/enum/FK fields accepted on create. */
  createFields: string[];
  /** Fields accepted on update (usually same as createFields). */
  updateFields: string[];
  /** Query params allowed as equality filters on list. */
  listFilters?: string[];
  /** Relations to include on every response. */
  include?: Record<string, unknown>;
  /** Optional side-effect called fire-and-forget after create or update. */
  afterWrite?: (id: string) => void;
  /** Relations to include on GET /:id (defaults to `include`). */
  detailInclude?: Record<string, unknown>;
  orderBy?: Record<string, unknown> | Record<string, unknown>[];
  /** Fields coerced from string -> Date. */
  dateFields?: string[];
  /** Fields coerced to string[] (accepts an array or a comma/newline string). */
  arrayFields?: string[];
  /** Fields coerced from a JSON string -> object (empty -> null). */
  jsonFields?: string[];
  /** Fields where an empty string is stored as null. */
  nullableFields?: string[];
}

function coerceValue(field: string, value: unknown, cfg: ResourceConfig): unknown {
  if (value === undefined) return undefined;

  if (cfg.dateFields?.includes(field)) {
    if (value === null || value === "") return null;
    const d = new Date(value as string);
    if (Number.isNaN(d.getTime())) throw new HttpError(400, `Invalid date in field "${field}"`);
    return d;
  }
  if (cfg.arrayFields?.includes(field)) {
    if (Array.isArray(value)) return value.map((v) => String(v));
    if (typeof value === "string") {
      return value
        .split(/[\n,]/)
        .map((s) => s.trim())
        .filter(Boolean);
    }
    return [];
  }
  if (cfg.jsonFields?.includes(field)) {
    if (value === null || value === "") return null;
    if (typeof value === "string") {
      try {
        return JSON.parse(value);
      } catch {
        throw new HttpError(400, `Invalid JSON in field "${field}"`);
      }
    }
    return value;
  }
  if (value === "" && cfg.nullableFields?.includes(field)) return null;
  return value;
}

function buildData(fields: string[], body: Record<string, unknown>, cfg: ResourceConfig) {
  const data: Record<string, unknown> = {};
  for (const field of fields) {
    const coerced = coerceValue(field, body?.[field], cfg);
    if (coerced !== undefined) data[field] = coerced;
  }
  return data;
}

function buildWhere(cfg: ResourceConfig, query: Record<string, unknown>) {
  const where: Record<string, unknown> = {};
  for (const filter of cfg.listFilters ?? []) {
    const value = query?.[filter];
    if (value !== undefined && value !== "") where[filter] = value;
  }
  return where;
}

export function registerCrud(app: FastifyInstance, cfg: ResourceConfig) {
  const model = () => (prisma as any)[cfg.model];
  const base = `/api/${cfg.path}`;

  app.get(base, async (req) => {
    return model().findMany({
      where: buildWhere(cfg, req.query as Record<string, unknown>),
      include: cfg.include,
      orderBy: cfg.orderBy,
    });
  });

  app.get(`${base}/:id`, async (req, reply) => {
    const { id } = req.params as { id: string };
    const rec = await model().findUnique({
      where: { id },
      include: cfg.detailInclude ?? cfg.include,
    });
    if (!rec) return reply.code(404).send({ error: "Not found" });
    return rec;
  });

  app.post(base, async (req, reply) => {
    const data = buildData(cfg.createFields, req.body as Record<string, unknown>, cfg);
    const rec = await model().create({ data, include: cfg.include });
    cfg.afterWrite?.(rec.id);
    reply.code(201);
    return rec;
  });

  app.patch(`${base}/:id`, async (req) => {
    const { id } = req.params as { id: string };
    const data = buildData(cfg.updateFields, req.body as Record<string, unknown>, cfg);
    const rec = await model().update({ where: { id }, data, include: cfg.include });
    cfg.afterWrite?.(rec.id);
    return rec;
  });

  app.delete(`${base}/:id`, async (req, reply) => {
    const { id } = req.params as { id: string };
    await model().delete({ where: { id } });
    reply.code(204);
    return null;
  });
}
