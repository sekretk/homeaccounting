# 0010 — MCP server on top of API v1

- **Status:** Accepted; "not in the API / MCP" superseded by [0011](0011-investments-in-api-and-mcp.md)
- **Date:** 2027-01-02
- **Related:** [0006](0006-personal-api-keys.md) (had put MCP off), [0008](0008-api-reports-scopes-idempotency.md), [docs/api.md](../../docs/api.md#mcp)

## Context

AI apps connect to services through MCP. The owner wants homeaccounting available there with the
existing API keys, next to the REST API.

## Decision

- **`POST /api/mcp`**, Streamable HTTP, stateless: official SDK (`@modelcontextprotocol/server`), which serves
  the 2026-07-28 protocol and older clients. No sessions, so GET and DELETE answer 405.
- **Each tool is one v1 request**, run in process with the caller's own key (`lib/mcp/call.ts`). Key, access
  level, validation and retry protection are v1's; `lib/mcp/tools.ts` only describes the tools.
- **Same personal keys**, `Authorization: Bearer`. A key is offered only the tools its access level allows,
  and v1 checks the level again on every call.
- **Adding needs a `requestKey`** (v1's `Idempotency-Key`), because models and clients do repeat calls.
- **Tools carry MCP annotations** (read-only, destructive) so that clients can ask before a change. They are
  hints: what really limits a misled model is the key's access level.
- **Origin** must be the app's own if the header is present; the browser session is never accepted.
- Not included: investments (0009), keys, passwords, vehicles' master data.

## Consequences

- A change in v1 reaches MCP by itself; a new v1 field or endpoint still needs its tool description.
- The MCP authorization spec describes OAuth for remote servers; a fixed key is outside it. Clients that let
  the user set a header work, clients that insist on OAuth do not.

## Alternatives considered

- **OAuth server** — needed for clients without custom headers; much more security-relevant code. Add it
  when such a client is wanted.
- **Separate MCP process calling v1 over HTTP** — another thing to deploy, no benefit.
