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
- `crud.ts` — `registerCrud(app, cfg)` is a factory generating GET list / GET :id / POST / PATCH / DELETE for one model from a `ResourceConfig`. Handles field coercion (string→Date/array/JSON, empty→null) via `dateFields`/`arrayFields`/`jsonFields`/`nullableFields`. `include` is applied on all reads; `detailInclude` is applied only on GET :id (use it for expensive joins like `_count` that shouldn't run on list queries). After every create and update it fires `cfg.afterWrite?.(id)` — a fire-and-forget side-effect hook (currently no resource sets one; it's a generic extension point).
- `resources.ts` — the array of `ResourceConfig` (one per model). Field whitelists here mirror `prisma/schema.prisma`; system fields (`id`/`createdAt`/`updatedAt`) are never client-settable.
- `index.ts` — Fastify app: loops `resources` through `registerCrud`, mounts uploads + meetings routes + the AI-logs viewer (`GET /api/logs/ai`), and maps `HttpError`/Prisma error codes (`P2025`→404, `P2002`→409, `P2003`→400) to clean JSON.

**Frontend** (`web/src/`):
- `types.ts` — `ColumnSpec` (table columns: render/badge/sort/filter/inline-edit) and `FieldSpec` (form fields: `text`/`textarea`/`select`/`combobox`/`date`/`datetime`/`json`/`list`/`file`), plus `buildZodSchema` which derives a react-hook-form schema from a field list. **Form values are always strings**; the API coerces them back to real types server-side. Use `type: "combobox"` with `groups` for grouped relation selects.
- `components/ResourceManager.tsx` — orchestrates one resource end to end: list query + `DataTable` + `ResourceForm` + delete confirm. Pages just pass it `columns`, `fields`, and an optional `scope` (e.g. `{ customerId }`) that is merged into both the list query and every create/update body.
- `components/Combobox.tsx` — searchable single-select (Popover + cmdk) for relation fields. Supports both flat `options: Option[]` and grouped `groups: OptionGroup[]` (heading + nested options). Use this instead of `<select>` whenever the option list is long or hierarchical.
- `hooks/useResource.ts` — generic TanStack Query hooks (list/item/create/update/delete) with optimistic updates, rollback, and `sonner` toasts. All queries for a resource share the `[apiPath, ...]` key prefix so invalidating `[apiPath]` refetches every view.
- `api.ts` — thin fetch wrapper; everything hits `/api/*` (Vite proxies to the backend, so single origin, no CORS).
- `pages/` — two master-detail workspaces plus a cross-customer view, routed in `main.tsx`:
  - **Customers:** `CustomersPage` (list) → `/customers/:id` `CustomerWorkspace` = `CustomerMasterList` + `CustomerDetail` (tabbed, tabs under `pages/tabs/`).
  - **Use cases:** `UseCasesPage` (list) → `/use-cases/:id` `UseCaseWorkspace` = `UseCaseMasterList` + `UseCaseDetail`. The detail is **not** tabbed: it stacks two inline-edit sections (Summary as plain text, Capabilities as markdown), each a view⇄edit toggle that saves via `useUpdateResource`.
  - `CrossCustomerPage` — aggregate view across customers.

### To add a model or field, edit in lockstep:
1. `prisma/schema.prisma` → run `prisma migrate dev`.
2. `server/resources.ts` → add/extend the `ResourceConfig` (field whitelists + coercion hints).
3. Frontend page → add to the `columns`/`fields` specs passed to `ResourceManager`.
4. If it's an enum or a free-text status set, update `web/src/enums.ts` and the badge tone tables in `web/src/badges.tsx`.

**Enums vs. free-text:** real Postgres enums (`FeatureStatus`, `ItemType`, `Classification`, `ArtifactType`, `CustomerStatus`) are frozen in the schema. `status`/`priority`/`severity` are stored as **free-text strings**; `enums.ts` defines the canonical UI value sets, but legacy/out-of-list values still render (neutral badge) and stay editable.

**Data model overview:**
- `UseCase` — standalone model: `useCaseNumber?`, `name`, `summary?`, `capabilitiesDoc?` (large markdown blob), `status` (`FeatureStatus`). No relations. (There is no longer a `Capability` model — it was removed; the embedding/matching layer went with it. `@xenova/transformers`/`sharp` remain in `package.json` but are currently unused, pending a future re-implementation.)
- `Customer` → `Meeting[]`, `Item[]`, `Todo[]`, `Bottleneck[]`, `Artifact[]`, `BusinessProcess[]`; also has `businessProcessDoc: String?` (cumulative markdown written by the AI extraction route and edited in `BusinessProcessTab` — a bespoke tab, not `ResourceManager`-driven). Note: `BusinessProcess` records (CRUD resource at `/api/business-processes`) and `businessProcessDoc` (a single markdown blob) are two separate concepts on the same customer.
- `Item` (requirement) → optionally linked to a `Meeting`; carries `meta: Json` (AI-generated items are tagged `meta.source = "transcript"`).

## Architecture: AI transcript pipeline

Separate from CRUD. Three independent endpoints extract structured data from an uploaded transcript; each can be retriggered individually from the UI.

**Files:**
- `server/uploads.ts` — multipart upload (`POST /api/uploads/transcript`, 15 MB cap) saves files under `uploads/<customerId>/<timestamp>_<name>` and returns a relative path stored in `Meeting.transcriptPath`. `resolveInsideUploads()` guards against path traversal.
- `server/ai.ts` — provider-abstracted extraction. `AI_PROVIDER` switches between `claude` (Anthropic SDK, `zodOutputFormat`) and `ollama` (local, JSON-schema-constrained). Three focused extraction functions, each with its own return type:
  - `extractSummary(transcript, attendees)` → `SummaryResult` (`overview`/`keyPoints`/`decisions`/`actionItems`); rendered to markdown via `formatSummary()` and saved in `Meeting.summary`.
  - `extractRequirements(transcript, attendees)` → `RequirementsResult` — array of `{ type: "custom_req"|"change_req"|"feedback", name, sourceText, description }`.
  - `extractBusinessProcesses(transcript, existingDoc, attendees)` → markdown string merged with `Customer.businessProcessDoc` (preserves and extends existing content; only overwrites contradicted details).
  - **System prompts live in Langfuse, not in code** — the single source of truth. `getSystemPrompt(name)` calls `lf.getPrompt(name)` on every extraction (names: `extract-summary`, `extract-requirements`, `extract-business-processes`). Caching is delegated to the Langfuse SDK's own in-process cache (default 60s TTL, stale-while-revalidate), so a prompt promoted to `production` in Langfuse takes effect within ~60s **with no restart**. There is **no hardcoded fallback**: if a prompt is missing (or the Langfuse client is null), extraction throws `Prompt <name> not found in Langfuse...`. The three prompts must be seeded in Langfuse before extractions run. The attendees list and transcript are injected into the *user* message (`userPrompt`/`bpUserPrompt`), never the system prompt.
- `server/langfuse.ts` — lazy singleton `getLangfuse()`. If `LANGFUSE_PUBLIC_KEY`/`LANGFUSE_SECRET_KEY` are absent the client is `null`: tracing calls are skipped (no-op), **but prompt fetches then hard-fail** (see `ai.ts` above — Langfuse is required for extractions, optional only for tracing). Each `callClaude`/`callOllama` call opens a Langfuse generation span with token usage.
- `server/ai-log.ts` — appends a JSONL entry to `logs/ai-processing.jsonl` after every processing step (step name, provider, model, success, duration, error). Read by the frontend AI Logs view via `GET /api/logs/ai?limit=` (capped at 500).
- `server/meetings.ts` — three routes share a common `loadMeetingAndTranscript()` helper:
  - `POST /api/meetings/:id/process/summary` — calls `extractSummary`, saves to `Meeting.summary`.
  - `POST /api/meetings/:id/process/requirements` — calls `extractRequirements`, then in one `$transaction` deletes prior AI items (`meta.source = "transcript"`) and recreates them from the extraction. Re-running is idempotent w.r.t. those items.
  - `POST /api/meetings/:id/process/business-processes` — calls `extractBusinessProcesses` with the current `Customer.businessProcessDoc` as context, then saves the merged markdown back to `Customer.businessProcessDoc`. This is **not** the same as the `BusinessProcess` CRUD resource (see below).

## Conventions

- **Prisma is the only schema authority.** Never alter table structure from the admin UI or any tool outside a Prisma migration.
- The generated Prisma client (`generated/prisma`) and `uploads/` are git-ignored; regenerate the client with `prisma generate` after pulling schema changes.
- Frontend UI is shadcn/ui (new-york style, slate base, Tailwind v4, Lucide icons) under `web/src/components/ui`; configured in `components.json`.
- Git: work on `dev`, merge to `main` only when satisfied.
