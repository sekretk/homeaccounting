# 0006 — Personal API keys and a versioned HTTP API

- **Status:** Accepted — extended 2027-01-01 by [0008](0008-api-reports-scopes-idempotency.md): `add` scope, idempotency keys, dictionary management with full access; MCP server added by [0010](0010-mcp-server.md)
- **Date:** 2027-01-01
- **Related:** [0002](0002-operator-import-api.md) (operator import, unchanged), [docs/api.md](../../docs/api.md)

## Context

The owner wants to automate things around the app (phone shortcuts, scripts, assistants). Everything
so far needs a browser session, except the operator SQL import, whose key grants full database
access and is therefore loopback-only (0002).

## Decision

- **Personal keys, managed in Account → API keys.** Each key belongs to a user, has a name, a scope
  (`read` or `write`) and an expiry (default 90 days, "never" possible). Revoking deletes the row.
- **The key is shown once; only its SHA-256 is stored** (`api_keys.hash`) plus a short prefix to
  recognise it. Keys are 256 random bits, so a slow password hash adds nothing.
- **Access follows the user**: each request re-checks `ALLOWED_EMAILS`, so removing a person there
  also disables their keys. Data is shared by the household, so keys are not row-scoped.
- **Separate `/api/v1/*` routes** that accept only the key, never the session cookie (no CSRF
  surface). The app's internal endpoints accept only the session and may change freely; v1 may only
  grow. Keys cannot manage keys, passwords, dictionaries or run the SQL import.
- **Same validation as the UI** (`lib/expenses/input.ts`, `lib/incomes/input.ts`, `lib/records.ts`).
  Names are accepted besides ids; unknown fields and parameters are errors rather than ignored.

## Consequences

- v1 is reachable from the internet, unlike the import. A leaked `write` key can add, change and delete
  financial entries until revoked, but cannot run SQL.
- No idempotency keys and no per-key rate limit yet; add them when a client needs them.

## Alternatives considered

- **Widening the operator key** — arbitrary SQL from the internet; rejected (0002).
- **One shared key in a cluster Secret** — no scopes, no per-tool revocation, needs kubectl.
- **OAuth / MCP server** — more moving parts than a household app needs; an MCP server could later be a
  thin client of v1.
