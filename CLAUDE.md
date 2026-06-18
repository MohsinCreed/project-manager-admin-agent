# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## What this is

Local admin tool for the "Project Manager - Admin Agent": a Dockerized Postgres DB (schema owned by Prisma) plus a single-origin web admin — a Fastify REST API and a React/Vite SPA — for CRUD over the data, with an AI transcript-processing layer. No auth; intended to run on localhost only.

## Commands

```powershell
# Database (Docker)
docker compose up -d postgres          # start Postgres (must be running for API/Prisma)
docker compose down                    # stop, keep data
docker compose down -v                 # stop and WIPE all data (drops the volume)

# App (host, pnpm)
pnpm install
pnpm dev                               # runs API (3001) + Vite (5173) concurrently
pnpm dev:api                           # API only (tsx watch server/index.ts)
pnpm dev:web                           # Vite only

# Prisma (schema is the single source of truth — see below)
pnpm exec prisma migrate dev --name <change>   # create + apply a migration (dev)
pnpm exec prisma migrate deploy                # apply existing migrations
pnpm exec prisma migrate status                # check drift
pnpm exec prisma generate                      # regenerate client into generated/prisma
pnpm exec prisma studio                        # DB GUI
```

Then open http://localhost:5173. There is **no test runner, linter, or production build script** configured — don't invent `pnpm test`/`pnpm lint`/`pnpm build` commands.

## Environment & networking gotchas

- Copy `.env.example` → `.env`. Keep `DATABASE_URL` in sync with the `POSTGRES_*` values.
- **Always use `127.0.0.1`, never `localhost`**, for the DB URL, the API host, and the Vite proxy target. On Windows `localhost` resolves to IPv6 (`::1`) first, which the Docker port mapping doesn't serve → Prisma `P1001`. This is why `server/index.ts`, `vite.config.ts`, and `.env.example` all hardcode `127.0.0.1`.
- Prisma 7 is Rust-free and does **not** auto-load `.env` or read `url` from the schema. The CLI gets its connection string from `prisma.config.ts`; the runtime gets it from `server/db.ts` via the `@prisma/adapter-pg` driver adapter. Both load `.env` through `dotenv`.
- TypeScript runs directly via `tsx` (no build step). Imports use explicit `.ts`/`.tsx` extensions (`allowImportingTsExtensions`). Frontend uses the `@/` alias → `web/src`.
- pnpm v11 requires explicit build-script approval for native packages. `protobufjs` (from `@xenova/transformers`) and `sharp` are approved in `.npmrc` via `onlyBuiltDependencies[]`. If `pnpm install` blocks on `[ERR_PNPM_IGNORED_BUILDS]`, add the offending package name there — **not** in the `pnpm` key in `package.json` (no longer read by pnpm v11). On Windows, if `pnpm exec prisma` fails, use the CMD shim directly: `node_modules\.bin\prisma.CMD`.

## Architecture: spec-driven CRUD

The whole app is generic CRUD driven by per-model config, on **both** ends. There is almost no per-model handwritten endpoint or table code.

**Backend** (`server/`):
- `db.ts` — exports the singleton `prisma` client (pg adapter).
- `crud.ts` — `registerCrud(app, cfg)` is a factory generating GET list / GET :id / POST / PATCH / DELETE for one model from a `ResourceConfig`. Handles field coercion (string→Date/array/JSON, empty→null) via `dateFields`/`arrayFields`/`jsonFields`/`nullableFields`. After every create and update it fires `cfg.afterWrite?.(id)` — a fire-and-forget side-effect hook (see capability embeddings below).
- `resources.ts` — the array of `ResourceConfig` (one per model). Field whitelists here mirror `prisma/schema.prisma`; system fields (`id`/`createdAt`/`updatedAt`) are never client-settable.
- `index.ts` — Fastify app: loops `resources` through `registerCrud`, mounts uploads + meetings + capability-sync routes, and maps `HttpError`/Prisma error codes (`P2025`→404, `P2002`→409, `P2003`→400) to clean JSON.

**Frontend** (`web/src/`):
- `types.ts` — `ColumnSpec` (table columns: render/badge/sort/filter/inline-edit) and `FieldSpec` (form fields), plus `buildZodSchema` which derives a react-hook-form schema from a field list. **Form values are always strings**; the API coerces them back to real types server-side.
- `components/ResourceManager.tsx` — orchestrates one resource end to end: list query + `DataTable` + `ResourceForm` + delete confirm. Pages just pass it `columns`, `fields`, and an optional `scope` (e.g. `{ customerId }`) that is merged into both the list query and every create/update body.
- `hooks/useResource.ts` — generic TanStack Query hooks (list/item/create/update/delete) with optimistic updates, rollback, and `sonner` toasts. All queries for a resource share the `[apiPath, ...]` key prefix so invalidating `[apiPath]` refetches every view.
- `api.ts` — thin fetch wrapper; everything hits `/api/*` (Vite proxies to the backend, so single origin, no CORS).
- `pages/` — `CustomersPage`, `CustomerWorkspace` (tabbed detail under `pages/tabs/`), `CapabilitiesPage`, `UseCasesPage`, `CrossCustomerPage`. Routing in `main.tsx`.

### To add a model or field, edit in lockstep:
1. `prisma/schema.prisma` → run `prisma migrate dev`.
2. `server/resources.ts` → add/extend the `ResourceConfig` (field whitelists + coercion hints).
3. Frontend page → add to the `columns`/`fields` specs passed to `ResourceManager`.
4. If it's an enum or a free-text status set, update `web/src/enums.ts` and the badge tone tables in `web/src/badges.tsx`.

**Enums vs. free-text:** real Postgres enums (`FeatureStatus`, `ItemType`, `Classification`, `ArtifactType`, `CustomerStatus`) are frozen in the schema. `status`/`priority`/`severity` are stored as **free-text strings**; `enums.ts` defines the canonical UI value sets, but legacy/out-of-list values still render (neutral badge) and stay editable.

**Data model overview:**
- `UseCase` → `Capability[]` (optional parent; capabilities can also form a chain via `followsId → Capability`).
- `Customer` → `Meeting[]`, `Item[]`, `Todo[]`, `Bottleneck[]`, `Artifact[]`.
- `Item` (requirement) → optionally linked to a `Meeting` and a `Capability`; carries `meta: Json` (AI-generated items are tagged `meta.source = "transcript"`).

## Architecture: AI transcript pipeline

Separate from CRUD. Processes an uploaded meeting transcript into a structured summary and requirement `Item`s, with automatic capability matching via embeddings.

**Files:**
- `server/uploads.ts` — multipart upload (`POST /api/uploads/transcript`, 15 MB cap) saves files under `uploads/<customerId>/<timestamp>_<name>` and returns a relative path the frontend stores in `Meeting.transcriptPath` via normal CRUD. `resolveInsideUploads()` guards against path traversal.
- `server/ai.ts` — provider-abstracted extraction. `AI_PROVIDER` switches between `claude` (Anthropic SDK, structured output via `zodOutputFormat`) and `ollama` (local, JSON-schema-constrained). Both return the same `TranscriptResult` shape (`overview`/`keyPoints`/`decisions`/`actionItems`/`requirements`). Each requirement has `name`, `type`, `sourceText` (verbatim transcript excerpt), and `description` (LLM interpretation). `formatSummary()` renders it to the markdown stored in `Meeting.summary`.
- `server/meetings.ts` — `POST /api/meetings/:id/process`: two-phase processing:
  1. **LLM phase** — `processTranscript()` extracts requirements (name, type, sourceText, description). The LLM is not involved in capability selection.
  2. **Embedding phase** — for each requirement, `findBestCapability(name + description, allCapsWithEmbeddings, MIN_SCORE)` runs cosine similarity and auto-links the best match. Skipped if fewer than `FALLBACK_THRESHOLD` (10) capabilities have embeddings.
  Then in one transaction: deletes prior AI-generated items, saves the summary, recreates `Item`s with `linkedCapabilityId` populated. Re-running is idempotent w.r.t. tagged items.

**Embedding layer** (capability matching):
- `server/embeddings.ts` — `generateEmbedding(text)` (lazy-inits `Xenova/all-MiniLM-L6-v2` via `@xenova/transformers`, 384 dims, ~25MB downloaded once to `.cache/transformers/`), `cosineSimilarity(a, b)`, `findBestCapability(queryText, caps, minScore)`.
- `server/capability-sync.ts` — `syncCapabilityEmbedding(id)` is called fire-and-forget via `afterWrite` in the capability `ResourceConfig` every time a capability is created or updated. `POST /api/capabilities/backfill-embeddings` triggers one-time population of existing capabilities (`embedding = []` is the "not yet embedded" sentinel).
- Tunable via `.env`: `CAPABILITY_MATCH_TOP_K` (default 20), `CAPABILITY_MATCH_MIN_SCORE` (default 0.4).
- **First-time setup after deploying:** hit `POST /api/capabilities/backfill-embeddings` once to populate existing capabilities; going forward new/updated ones embed automatically.

## Conventions

- **Prisma is the only schema authority.** Never alter table structure from the admin UI or any tool outside a Prisma migration.
- The generated Prisma client (`generated/prisma`) and `uploads/` are git-ignored; regenerate the client with `prisma generate` after pulling schema changes.
- Frontend UI is shadcn/ui (new-york style, slate base, Tailwind v4, Lucide icons) under `web/src/components/ui`; configured in `components.json`.
- Git: work on `dev`, merge to `main` only when satisfied.
