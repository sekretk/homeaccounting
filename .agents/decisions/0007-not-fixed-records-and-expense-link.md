# 0007 — "Not fixed" garage records; linking from the expense side

- **Status:** Accepted
- **Date:** 2027-01-01
- **Related:** amends [0003](0003-vehicles-and-incidents.md) and [0004](0004-entry-ux-and-admin.md)

## Context

`planned` covered both "service to do" and "open problem". A problem that is not fixed has its own
date (when it was noticed), may already have cost money (diagnostics) and needs more attention than a
plan. Expenses could be linked to a record only from the record's page, not while entering the spend.

## Decision

- `vehicle_incidents.status` has a third value, **`open`** ("Not fixed"), listed above planned items.
  Existing rows stay `planned`; the owner reclassifies them by hand.
- `date` means: done → when done, open → when noticed, planned → when due. Fixing a problem sets `date`
  to the fix date and keeps the old one in **`noticed_date`**.
- Costs logged on an open record count in service totals only once it is fixed (as for planned ones);
  linked expenses always show.
- The expense form and inline editor have an **optional "Garage record"** picker (any status; not fixed
  first). It is the only optional field of an expense. The link stays `expenses.incident_id`, so an
  expense still belongs to at most one record and household totals don't change.

## Alternatives considered

- **Automatic linking by category or amount** — rejected already in 0003: too unreliable.
- **A separate table for problems** — a problem becomes a service record when fixed; moving rows
  between tables would lose links.
