# 0003 — Vehicles, incidents and their link to expenses

- **Status:** Accepted — amended 2026-11-28 by [0004](0004-entry-ux-and-admin.md): shown as **Garage** with **service records** / **to-dos** (DB names unchanged); record counterparties use the shared `counterparties` dictionary; 2027-01-01 by [0007](0007-not-fixed-records-and-expense-link.md): `open` status, linking from the expense
- **Date:** 2026-11-28
- **Related:** [0001](0001-seed-and-import-data.md), [0002](0002-operator-import-api.md)

## Context

`Auto.xlsx` (private, git-ignored) tracks the family's vehicles: per vehicle a **service log**
(date, mileage, work, parts/labour cost, total, counterparty, comment) with a **report block** on the
right (purchase price, current value, service per month, depreciation, cost of ownership), plus fuel
logs. Pajero Sport, Chevrolet Aveo and CFMOTO 250NK are in use; Duster, Opel Astra, Bandit and the
Renault Sandero sheets are history. Rows **without a date** at the bottom of a log are a to-do list
(open problems, planned work).

The owner wants per-vehicle statistics and to tie a vehicle event ("incident") to the real household
expenses it caused — one incident, many expenses.

Only ~2 of 14 sampled service rows also exist in the main expense spreadsheet: the two sources
overlap partially and inconsistently (car rows split parts/labour, many were never entered as
household expenses).

## Decision

- **Model**: `Vehicle` 1—n `VehicleIncident` 1—n `Expense` (`expenses.incident_id`, nullable,
  `ON DELETE SET NULL`). An expense belongs to at most one incident.
- **The vehicle log is separate from household expenses.** Incident costs (`parts_cost`,
  `labor_cost`, `total`) are the vehicle's own record and are **not** counted in household totals.
  Real household expenses are linked to incidents **by hand** on the incident page (candidates:
  unlinked expenses within ±N days, text search). No automatic matching — the overlap is too
  unreliable.
- **One incident per log row.** Dated rows → `status = done`; undated rows → `status = planned`
  (open problem / to-do, `date` null). Planned items can be marked done (dated today) in one tap.
- **Vehicles**: active ones shown by default; old ones imported with `archived = true` (history and
  statistics kept, hidden from default lists).
- **Fuel logs are not imported** (owner's choice); statistics are service-based.
- **Statistics** (computed, `apps/web/src/lib/vehicle-stats.ts`), mirroring the sheets' report blocks:
  service total, months of ownership (purchase date or first record → today, or last record if
  archived), service per month, depreciation (purchase − current value), cost of ownership per
  month/year (service + depreciation), distance in log (max − min mileage), service per km, cost by
  year, linked-expense total, open/planned count.
- **Import**: `npm run data:convert` reads `Auto.xlsx` (if present) and adds a `vehicles` section to
  the import format (`ImportFile.vehicles`, `packages/db/src/import/vehicles.ts`) and to
  `data/import.sql`. Purchase/current price come from the report block labels; VIN from
  "VIN: …" cells / the "Общая информация об авто" sheet. Imports are idempotent and never overwrite
  in-app edits: vehicles by name, incidents by `(source_sheet, source_row)` — `ON CONFLICT DO NOTHING`.
- **Dev seed**: synthetic vehicles (family car with planned items, scooter, archived old car) and a
  few demo links from `авто` expenses to incidents.

## Consequences

- Household reports stay exactly as the main spreadsheet defines them; vehicle pages give the car
  view. Linking makes "what did this repair really cost us" visible without double counting.
- Some report numbers differ from the spreadsheet's formulas (e.g. service per month uses months of
  ownership); the method is stated on the page.
- Values copied from sheet templates (e.g. Bandit's "current value" 920 000) are imported as-is and
  should be corrected in the app.
- Re-importing a corrected `Auto.xlsx` adds new rows only; edited/deleted incidents stay as edited.

## Alternatives considered

- **Service rows as household expenses** (with or without duplicate detection) — rejected by the
  owner: would change household totals and risk double counting.
- **Grouping rows into one incident per visit (same date/mileage)** — rejected in favour of one row =
  one incident; merging can be done by hand.
- **Many-to-many incident ↔ expense** — unnecessary: an expense is caused by at most one event.
- **Reuse projects for incidents** — projects are household-wide and long-running; incidents are
  per vehicle with mileage, status and their own costs.
