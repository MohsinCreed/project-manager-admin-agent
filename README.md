# Project Manager - Admin

Local foundation for the Project Manager / Admin tool. This repo currently contains
**infrastructure and the data model only** — no application UI or scripts yet.

## Architecture

| Component   | Runs in | Role |
|-------------|---------|------|
| PostgreSQL  | Docker  | Holds the application data. Schema is owned by Prisma. |
| NocoDB      | Docker  | No-code UI / grid layer over the Postgres data. |
| Prisma      | Host (pnpm) | Single owner of the schema and migrations. |

```
host machine                      docker network "appnet"
┌─────────────┐                  ┌──────────────────────────────┐
│  Prisma CLI │ ── localhost ──▶ │  postgres:16  (vol: postgres_data) │
│  (pnpm)     │     :5432        │        ▲                       │
└─────────────┘                  │        │ host "postgres":5432  │
                                 │  nocodb (vol: nocodb_data)     │ ──▶ http://localhost:8080
                                 └──────────────────────────────┘
```

Prisma runs on the **host** and connects to Postgres via the published port
(`localhost:5432`). NocoDB runs **inside Docker** and reaches Postgres by the
service hostname `postgres` on the shared `appnet` network.

## Prerequisites

- Docker Desktop (Compose v2+)
- Node.js (tested with v24)
- pnpm (tested with v11)

## First-time setup

```powershell
# 1. Configure environment
copy .env.example .env        # then edit POSTGRES_PASSWORD / DATABASE_URL
                              #   (keep DATABASE_URL in sync with POSTGRES_*)

# 2. Install dependencies
pnpm install

# 3. Start Postgres only, then create the database schema
docker compose up -d postgres
pnpm exec prisma migrate dev   # applies migrations + generates the client

# 4. Start the UI layer
docker compose up -d nocodb
```

## Everyday commands

| Task | Command |
|------|---------|
| Start the whole stack | `docker compose up -d` |
| Stop the stack (keep data) | `docker compose down` |
| Stop and **wipe** all data/volumes | `docker compose down -v` |
| Tail logs | `docker compose logs -f` |
| Service status / health | `docker compose ps` |

### Database / Prisma

Prisma 7 reads its connection string from `prisma.config.ts` (which loads `.env`
via `dotenv`). The `prisma-client` generator emits the client to `generated/prisma`
(git-ignored).

| Task | Command |
|------|---------|
| Create + apply a new migration (dev) | `pnpm exec prisma migrate dev --name <change>` |
| Apply existing migrations (CI / prod-style) | `pnpm exec prisma migrate deploy` |
| Check migration / drift status | `pnpm exec prisma migrate status` |
| Regenerate the client | `pnpm exec prisma generate` |
| Browse data in a local GUI | `pnpm exec prisma studio` |

> **Schema ownership:** make all schema changes in `prisma/schema.prisma` and
> migrate. Do **not** alter table structure from the NocoDB UI — Prisma must
> stay the source of truth.

## Where NocoDB lives

- **UI:** http://localhost:8080 (create an admin account on first visit).
- NocoDB stores its own metadata in the `nocodb_data` volume (separate from your
  application data).
- To view the application data, add Postgres as a **data source** inside NocoDB:
  - Host: `postgres`  (the Docker service name — not `localhost`)
  - Port: `5432`
  - Database: `pma`  (or your `POSTGRES_DB`)
  - User / Password: your `POSTGRES_USER` / `POSTGRES_PASSWORD` from `.env`

  After connecting, the seven Prisma tables (Capability, Customer, Meeting, Item,
  Todo, Bottleneck, Artifact) will appear as grids.

## Data model

Seven models with `createdAt` / `updatedAt` on each:

- **Capability** — name, agent (`helpdesk|admin`), description, status (`live|beta|roadmap`)
- **Customer** — name, tier, pilotStage, owner, contractStatus, notes
- **Meeting** — → Customer, occurredAt, transcriptPath, attendees, summary
- **Item** — → Meeting (nullable), → Customer, type (`feedback|custom_req|interest|misc`),
  rawText, interpretedText, → Capability (nullable), classification
  (`standard|config|custom|roadmap|out_of_scope`), status, priority, jiraKey, meta (JSON)
- **Todo** — → Customer (nullable), → Item (nullable), description, status, due, owner
- **Bottleneck** — → Customer (nullable), description, severity, status, meta (JSON)
- **Artifact** — → Customer, type (`prd|spec|mmd`), path, version

Relationships: a Customer has many Meetings, Items, Todos, Bottlenecks, Artifacts;
a Meeting has many Items; a Capability has many Items (via `linkedCapability`);
an Item has many Todos.

## Volumes

- `postgres_data` — application data (PostgreSQL).
- `nocodb_data` — NocoDB metadata.

Both are Docker-managed named volumes. `docker compose down -v` removes them
(destroys all data).
