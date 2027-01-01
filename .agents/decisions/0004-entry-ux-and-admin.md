# 0004 — Entry UX, Admin dictionaries, income currency

- **Status:** Accepted — amended 2027-01-01 by [0007](0007-not-fixed-records-and-expense-link.md): expenses have one optional field, the garage record
- **Date:** 2026-11-28
- **Related:** [0001](0001-seed-and-import-data.md), [0003](0003-vehicles-and-incidents.md)

## Context

Day-to-day use is entering expenses (mostly on a phone) and browsing recent ones. Month pages made
"what did I add lately" awkward; free-text pickers let typos create near-duplicate categories and
counterparties (the spreadsheet history shows hundreds of them). Dictionaries were spread over several
pages, and incomes received in USD/UZS had no way to record the rate and tax.

## Decision

**Lists (Expenses, Incomes)**
- Newest first, no month pages. `EXPENSES_PAGE_SIZE` (50, `apps/web/src/lib/config.ts`) rows rendered
  on the server, the next chunk fetched when the bottom is near (`/api/expenses`, `/api/incomes`,
  cursor = last id; `hooks/use-infinite-list.ts`). Sticky day headers with day totals.
  How to change the size: skill `.claude/skills/configure-expense-list`.
- Row actions (edit, delete) appear on hover/focus on devices with hover; on touch screens they are
  always visible (mobile first, `AGENTS.md`). Delete needs a second tap.
- Edit turns the row into fields; each field **saves on blur** (pickers/slider on pick/commit) through a
  server action that re-validates.

**Add expense**
- Date defaults to today, with previous/next-day buttons; next is disabled on today.
- Category, counterparty, bank, project are searchable comboboxes over **existing entries only** — the
  form cannot create dictionary entries (that is Admin's job). Options are sorted by use in the last
  `SUGGEST_SORT_WINDOW` (200) expenses; category and counterparty also show chips for the top
  `SUGGEST_TOP_COUNT` in the last `SUGGEST_TOP_WINDOW` (100). Served by `/api/suggest` (backend sorts).
- **All fields are mandatory**, validated on the server. Project is mandatory as an explicit choice,
  with "No project" as a valid answer (most expenses have none).
- Coefficient is a slider (0–1, step 0.05), default 1.

**Colors** — projects and income sources have a `color` (hex). Generated on create (least-used color of
a fixed 12-color palette, `lib/colors.ts`), editable in Admin, used on badges. Existing rows were
backfilled by migration from the same palette.

**Admin** (`/admin`) — one place for every dictionary: categories (tree), projects (tree, color,
finished = archived), banks, counterparties, income sources (color), vehicles. Rename saves on blur;
archive/restore instead of delete. Archived entries stay on existing records but are not offered in
pickers. **Counterparties are shared by expenses and garage records** (records moved from free text to
`counterparty_id`, names matched case-insensitively, missing ones created).

**Income currency** — `incomes.currency` (RUB | USD | UZS). For USD/UZS the form asks for the rate
(₽ per unit) and tax %; stored as `amount_usd`/`amount_uzs`, `rate_usd_rub`/`rate_uzs_rub`, `tax_rate`,
with `amount_rub` = amount × rate and `tax_due` = amount_rub × tax %. History backfilled: a row with a
foreign amount is in that currency.

**Navigation** — Overview · Expenses · Incomes · Reports · Garage · Admin. The car section is called
**Garage**; its items are **service records** (done) and **to-dos** (planned / open problems). The word
"incident" was dropped from the UI for its negative connotation; database names
(`vehicle_incidents`, `expenses.incident_id`) are unchanged to avoid a pointless migration.

**Import UI removed** — imports are rare and manual (ADR 0002 runbook); there is no import page.

## Consequences

- New entries can only use curated names, so the dictionaries stop growing typos; adding a name is a
  deliberate step in Admin.
- The 8,040 staged problem rows from the initial import are no longer reviewable in the UI; they are
  resolved manually (edit `data/unsorted.json` / SQL, re-run `scripts/prod-import.sh`).
- Hover-only actions on desktop rely on `@media (hover: hover)`; touch devices always show them.
