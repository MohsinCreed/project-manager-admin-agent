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

## Architecture: spec-driven CRUD

The whole app is generic CRUD driven by per-model config, on **both** ends. There is almost no per-model handwritten endpoint or table code.

**Backend** (`server/`):
- `db.ts` — exports the singleton `prisma` client (pg adapter).
- `crud.ts` — `registerCrud(app, cfg)` is a factory generating GET list / GET :id / POST / PATCH / DELETE for one model from a `ResourceConfig`. It also handles field coercion (string→Date/array/JSON, empty→null) via the `dateFields`/`arrayFields`/`jsonFields`/`nullableFields` config, and `HttpError` for client errors.
- `resources.ts` — the array of `ResourceConfig` (one per model). Field whitelists here mirror `prisma/schema.prisma`; system fields (`id`/`createdAt`/`updatedAt`) are never client-settable.
- `index.ts` — Fastify app: loops `resources` through `registerCrud`, mounts uploads + meetings routes, and maps `HttpError`/Prisma error codes (`P2025`→404, `P2002`→409, `P2003`→400) to clean JSON.

**Frontend** (`web/src/`):
- `types.ts` — `ColumnSpec` (table columns: render/badge/sort/filter/inline-edit) and `FieldSpec` (form fields), plus `buildZodSchema` which derives a react-hook-form schema from a field list. **Form values are always strings**; the API coerces them back to real types server-side.
- `components/ResourceManager.tsx` — orchestrates one resource end to end: list query + `DataTable` + `ResourceForm` + delete confirm. Pages just pass it `columns`, `fields`, and an optional `scope` (e.g. `{ customerId }`) that is merged into both the list query and every create/update body.
- `hooks/useResource.ts` — generic TanStack Query hooks (list/item/create/update/delete) with optimistic updates, rollback, and `sonner` toasts. All queries for a resource share the `[apiPath, ...]` key prefix so invalidating `[apiPath]` refetches every view.
- `api.ts` — thin fetch wrapper; everything hits `/api/*` (Vite proxies to the backend, so single origin, no CORS).
- `pages/` — `CustomersPage`, `CustomerWorkspace` (tabbed detail under `pages/tabs/`), `CapabilitiesPage`, `CrossCustomerPage`. Routing in `main.tsx`.

### To add a model or field, edit in lockstep:
1. `prisma/schema.prisma` → run `prisma migrate dev`.
2. `server/resources.ts` → add/extend the `ResourceConfig` (field whitelists + coercion hints).
3. Frontend page → add to the `columns`/`fields` specs passed to `ResourceManager`.
4. If it's an enum or a free-text status set, update `web/src/enums.ts` and the badge tone tables in `web/src/badges.tsx`.

**Enums vs. free-text:** real Postgres enums (`AgentType`, `CapabilityStatus`, `ItemType`, `Classification`, `ArtifactType`, `CustomerStatus`) are frozen in the schema. `status`/`priority`/`severity` are stored as **free-text strings**; `enums.ts` defines the canonical UI value sets, but legacy/out-of-list values still render (neutral badge) and stay editable.

## Architecture: AI transcript pipeline

Separate from CRUD. Lets a meeting's uploaded transcript be summarized and turned into requirement `Item`s.

- `server/uploads.ts` — multipart upload (`POST /api/uploads/transcript`, 15 MB cap) saves files under `uploads/<customerId>/<timestamp>_<name>` and returns a relative path the frontend stores in `Meeting.transcriptPath` via normal CRUD. `resolveInsideUploads()` guards against path traversal; the `uploads/` dir is git-ignored.
- `server/ai.ts` — provider-abstracted extraction. `AI_PROVIDER` switches between `claude` (Anthropic SDK, structured output via `zodOutputFormat`) and `ollama` (local, JSON-schema-constrained). Both return the same `TranscriptResult` shape (`overview`/`keyPoints`/`decisions`/`actionItems`/`requirements`). `formatSummary()` renders it to the markdown stored in `Meeting.summary`.
- `server/meetings.ts` — `POST /api/meetings/:id/process`: reads the transcript file, runs the provider, then in one transaction deletes prior AI-generated items (tagged `meta.source = "transcript"`), saves the summary, and recreates `Item`s from the extracted requirements. Re-running is idempotent w.r.t. those tagged items.

## Conventions

- **Prisma is the only schema authority.** Never alter table structure from the admin UI or any tool outside a Prisma migration.
- The generated Prisma client (`generated/prisma`) and `uploads/` are git-ignored; regenerate the client with `prisma generate` after pulling schema changes.
- Frontend UI is shadcn/ui (new-york style, slate base, Tailwind v4, Lucide icons) under `web/src/components/ui`; configured in `components.json`.
- Git: work on `dev`, merge to `main` only when satisfied.
