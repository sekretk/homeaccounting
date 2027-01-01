# 0008 — API v1: reports, three access levels, retry protection, dictionaries

- **Status:** Accepted
- **Date:** 2027-01-01
- **Related:** extends [0006](0006-personal-api-keys.md); [0004](0004-entry-ux-and-admin.md), [docs/api.md](../../docs/api.md)

## Context

An assistant (OpenClaw) should do through the API what the owner does in the app: read reports, add
entries and manage existing ones. Such a client is a language model: it retries, it is bad at adding
up hundreds of rows, and it may read hostile text.

## Decision

- **Reports are computed on the server** (`/reports/expenses|incomes|balance|vehicles`, grouping by up
  to two dimensions), with the same filters as the lists. `sumAdjusted` (amount × coefficient) is the
  household figure, as in the app.
- **Three key levels**, each including the previous: `read`, `add` (create expenses, incomes and garage
  records) and `write` ("full access": change, delete, dictionaries). `add` limits what a misled
  assistant can damage. Existing `write` keys keep working and also get the new endpoints.
- **`Idempotency-Key` on POST.** The key is reserved in `api_requests` before the work starts, so even
  simultaneous retries create one entry; a retry gets the stored first answer. Refused requests free the
  key. If a request died midway the outcome is unknown: 409, and the client checks with GET. Kept 30 days.
  The header is optional; nothing tries to guess duplicates, since two equal coffees a day are real.
- **Dictionaries: create, rename, move, archive, with full access only.** This relaxes "keys cannot manage
  dictionaries" (0006). Adding a name stays a separate, deliberate call as in 0004: an expense with an
  unknown name is still refused. Names equal except for case are refused, because the API looks names up
  without case. No delete: archive, as in Admin.
- Vehicles are still created and edited only in the app (they need an icon, see `AGENTS.md`).

## Alternatives considered

- **Automatic duplicate detection** (same date, amount, counterparty) — refuses legitimate entries.
- **Free-form SQL or a query language for reports** — too much power for a key and hard to keep stable.
