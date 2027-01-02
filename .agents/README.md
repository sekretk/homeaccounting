# Agent harness

Context for coding agents (and humans) working in this repo. Read this before changing anything.

## Layout

| Path | What |
|---|---|
| `apps/web` | Next.js 16 app (App Router, server actions, Auth.js v5, shadcn/ui + Tailwind v4) |
| `packages/db` | Prisma 7 schema + migrations, import pipeline (`src/import`: expenses, incomes, vehicles), scripts, dev seed |
| `helm/homeaccounting` | k3s chart; migrations run as a pre-upgrade hook Job |
| `.github/workflows` | `pr-check.yml` (checks + auto-merge), `release.yml` (deploy on push to main) |
| `.agents/decisions` | Decision records — **why** things are the way they are |
| `.claude/skills` | Project skills, e.g. `configure-expense-list` (page size, suggestion windows) |

## Ground rules

- **The repo is public.** Never commit real financial data, the spreadsheet, or anything derived
  from it (`*.xlsx` and `/data/` are git-ignored). See [decision 0001](decisions/0001-seed-and-import-data.md).
- Every merge to `main` deploys to production automatically. Keep `main` releasable.
- Schema changes go through `npm run db:migrate:dev -- --name <change>`; commit the migration.
- Secrets live in GitHub (Actions secrets / `ALLOWED_EMAILS` variable) and are synced to the cluster
  by the release; never put them in the repo or the chart.
- **Mobile first** — design for a phone screen first (see [AGENTS.md](../AGENTS.md#ui-mobile-first)).
- Before finishing: `npm run typecheck && npm run build`, and `npm run dev` to try the UI
  (login `admin` / `admin`, dev only).

## Decisions

Add a record when you make a choice a future reader would otherwise have to reverse-engineer.
Copy the format of an existing file; number sequentially; never rewrite an accepted record —
supersede it with a new one and link both ways.

| # | Decision | Status |
|---|---|---|
| [0001](decisions/0001-seed-and-import-data.md) | Seed and import data: synthetic dev seed in git, real data as uncommitted JSON uploaded in the app | Accepted |
| [0002](decisions/0002-operator-import-api.md) | Operator import: plain SQL through the app, API key set with kubectl, loopback (port-forward) only | Accepted |
| [0003](decisions/0003-vehicles-and-incidents.md) | Vehicles: separate service log, one incident per row (planned = undated), expenses linked to incidents by hand | Accepted |
| [0004](decisions/0004-entry-ux-and-admin.md) | Entry UX: chunked lists, frequency-ranked pickers over existing entries only, all fields required; Admin for all dictionaries; income currency | Accepted |
| [0005](decisions/0005-overview-widgets-and-reports.md) | Overview widgets with one endpoint each; chart conventions; soft random colors; Reports tabs with AND-filtered expenses | Accepted |
| [0006](decisions/0006-personal-api-keys.md) | Personal API keys (hashed, scoped, expiring) for a separate `/api/v1`; operator import stays loopback-only | Accepted |
| [0007](decisions/0007-not-fixed-records-and-expense-link.md) | Garage records can be "not fixed" (`open`); expenses pick an optional garage record | Accepted |
| [0008](decisions/0008-api-reports-scopes-idempotency.md) | API v1: server-side reports, read / add / full access, `Idempotency-Key`, dictionary management | Accepted |
| [0009](decisions/0009-investments.md) | Investments: recorded surplus is never recalculated; daily T-Invest update by a CronJob that calls the app; token only in the cluster | Accepted |
| [0010](decisions/0010-mcp-server.md) | MCP server at `/api/mcp`: each tool is a v1 request with the same personal keys; no OAuth | Accepted |
| [0011](decisions/0011-investments-in-api-and-mcp.md) | Investments in `/api/v1` and MCP for every key; lowering a sum needs full access | Accepted |
