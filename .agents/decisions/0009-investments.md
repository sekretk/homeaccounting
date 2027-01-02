# 0009 — Investments page and daily T-Invest update

- **Status:** Accepted; "not in the API / MCP" superseded by [0011](0011-investments-in-api-and-mcp.md)
- **Date:** 2027-01-02
- **Related:** [0001](0001-seed-and-import-data.md), [0002](0002-operator-import-api.md), [0005](0005-overview-widgets-and-reports.md)

## Context

A private file-based tracker answered: was investing in the ИИС better than prepaying the mortgage?
It moves into the app, with a daily update from the T-Invest API.

## Decision

- **Formula** (`lib/investments/calc.ts`): surplus = portfolio − paid in + tax refunds − interest saved +
  dividends. Interest saved = for every month from the first to the current one, cumulative paid in ×
  rate / 12, including months without a row. Months are Moscow months; the server runs in UTC.
- **Recorded surplus is never recalculated.** A snapshot keeps the surplus of its moment, also after the
  rate or an old month changes. Early history came from a spreadsheet that accrued interest differently.
  The headline number uses the current parameters, so it can differ from the last point of the chart.
- **Positions** are stored with the snapshot, so viewing the page never calls T-Invest.
- **The CronJob only calls the app** (`POST /api/jobs/investments`, daily 21:00 Moscow). The T-Invest token
  stays in one place and the calculation exists once. The job key can only start an update; the answer
  has no amounts.
- **A failed update records no snapshot**, only the error and time, which the page shows.
- **Secrets:** `homeaccounting-tinvest` in the cluster, written by `scripts/tinvest-key.mjs` (hidden input,
  refuses a token that can trade). Not in git, GitHub or the database. The script checks the token from the
  pod, since T-Invest may be unreachable from a laptop.
- **TLS:** T-Invest is signed by the Russian state root CA. It is trusted only for T-Invest requests, never
  through `NODE_EXTRA_CA_CERTS`; verification stays on.
- **Access:** everyone who can sign in, like the rest of the app. Not in `/api/v1`.
- **History** is imported as in 0002, from `data/investments.sql`; existing rows are never overwritten.

## Alternatives considered

- **A job that calls T-Invest and writes to the database itself** — a second copy of the formula and of the
  token, and "Update now" would need its own path.
- **Live positions on every view** — slow, and the page would break whenever T-Invest does.
