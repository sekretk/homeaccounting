# 0001 — Seed and import data

- **Status:** Accepted — amended 2026-11-28 by [0004](0004-entry-ux-and-admin.md): there is no import page any more; imports are manual (ADR 0002)
- **Date:** 2026-11-28

## Context

The household's history (2014–2026, ~17k rows: expenses, incomes, a dictionary of categories,
projects, banks, counterparties and income sources) lives in a private spreadsheet,
`Траты_Доходы.xlsx`. It must get into the production database, and developers need realistic data
locally.

Constraints:

- **The GitHub repo is public.** Anything committed — seed files, SQL migrations, fixtures — exposes
  the family's finances. Making the repo private was considered and rejected: on GitHub Free it
  disables auto-merge and branch-ruleset enforcement, which the delivery pipeline relies on.
- **The data is messy.** Validated against its own `dictionary` sheet, ~45% of rows have problems:
  152 category names, 128 project names and 8 bank names not in the dictionary, invalid dates,
  missing amounts, sheets in unrecognised layouts. These rows must be kept and fixed by hand, not
  dropped or silently auto-created.
- The production database (shared Postgres in the cluster) is not reachable from developer
  machines; deploys happen only through the release pipeline.

## Decision

1. **Two kinds of data, never mixed**
   - *Dev seed* — `packages/db/seed/dev.json`, **committed and synthetic**: public dictionary
     categories/banks, fictional projects, generated amounts (deterministic generator
     `packages/db/scripts/gen-dev-seed.ts`), plus deliberately broken rows that exercise the review
     screen. Loaded automatically by `npm run dev` when the local DB is empty. Dev login `admin` /
     `admin` exists only in the local `.env` allowlist.
   - *Real data* — **never committed.** `npm run data:convert` converts the spreadsheet locally into
     `data/import.json` (dictionary + valid rows) and `data/unsorted.json` (problem rows with their
     issue codes). `/data/` and `*.xlsx` are git-ignored.

2. **One JSON import format** (`ImportFile`, `format: "homeaccounting-import"`, `version: 1`) for both
   the dev seed and real data, so both go through the same pipeline. The app no longer reads xlsx;
   `exceljs` is a dev dependency of the converter only.

3. **Import happens in the app**: a signed-in user uploads the JSON at `/import`. No database access
   from outside the cluster, no data in the release pipeline.

4. **Staging + review instead of rejecting rows.** Every row is stored in `import_rows` with its raw
   values. Rows that validate become expenses/incomes immediately; the rest stay `pending` with
   machine-readable issue codes (`unknown:<kind>:<name>`, `missing:*`, `invalid:*`, `range:date`,
   `layout:unknown`). Fixes:
   - map an unknown name once (`import_mappings`) → every row using it is retried;
   - create the name as a new dictionary entry, or clear it;
   - edit a single row, discard it, or discard/restore a whole sheet.
   Re-uploading is idempotent per `(sheet, row_number)`: imported and discarded rows are never touched.

5. **One validator** (`packages/db/src/import/validate.ts`, pure, no DB) used by both the offline
   converter and the server, so `import.json` / `unsorted.json` split rows exactly as the app will.

## Consequences

- No personal data in git history; the repo can stay public with full automation.
- Developers get realistic, reproducible data without access to the real spreadsheet; CI loads the
  dev seed on every PR, so schema changes that break the import fail early.
- Production import is a manual step (upload in the browser) — acceptable for a one-off migration
  plus occasional re-uploads.
- The dev seed does not cover every real-world quirk; when the converter learns a new spreadsheet
  layout, add an equivalent synthetic case to the generator.
- Parsing rules worth knowing (implemented in `src/import/xlsx.ts`): old sheets write the date only on
  the first row of a day (later rows inherit it, flagged `dateInherited`); template rows holding only
  formulas or a pre-filled coefficient are skipped; tags are free-form and auto-created.

## Alternatives considered

- **Commit real data as a seed migration** — rejected: public repo.
- **Private repo + committed data** — rejected: GitHub Free loses auto-merge and rule enforcement.
- **Separate private data repo pulled by the release** — workable, but more moving parts (extra
  token, coupling data to deploys) than an upload page.
- **Upload the xlsx directly** — replaced by JSON: keeps spreadsheet parsing out of the production
  app and lets the problem rows be reviewed/edited as a plain file before upload.
- **Reject or auto-create unknown names** — rejected: either loses rows or pollutes the dictionary
  with hundreds of near-duplicates (`еда работа костя` vs `еда работа`).
