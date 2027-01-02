# 0011 — Investments in API v1 and MCP

- **Status:** Accepted
- **Date:** 2027-01-02
- **Related:** [0009](0009-investments.md) and [0010](0010-mcp-server.md) (both had left this out), [0008](0008-api-reports-scopes-idempotency.md)

## Decision

- `/api/v1/investments` (read), `/months` and `/refresh` (add), `/settings` (full access), and one MCP tool
  for each. The checks are the page's own (`lib/investments/input.ts`).
- **No separate permission:** every key can read investments, as every signed-in user can open the page.
  Keys issued earlier get this too.
- **Adding to a month is additive**, so it is an "add"; a negative amount lowers a recorded sum and needs
  full access.
- **A refresh records a snapshot**, exactly like "Update now" and the daily job.
- Single snapshots are not exposed; the months carry the last one of each month.
