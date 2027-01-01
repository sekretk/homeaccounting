# HTTP API (`/api/v1`)

For scripts, phone shortcuts and assistants. Why it is built this way:
[decision 0006](../.agents/decisions/0006-personal-api-keys.md).

## Key

Create one in the app: **Account → API keys** (tap your email in the menu). The key is shown once.
Use one key per tool, read-only unless it has to add or change data. Revoking works immediately.

```bash
export HA_KEY=ha_…
export HA=https://homeaccounting.boysthings.top/api/v1

# what names can I use?
curl -H "Authorization: Bearer $HA_KEY" $HA/dictionaries

# add an expense
curl $HA/expenses -H "Authorization: Bearer $HA_KEY" -H "Content-Type: application/json" \
  -d '{"description":"Oil","amount":4200,"category":"car","counterparty":"Garage Ltd","record":12}'

# filters; let curl encode non-Latin names
curl -G $HA/expenses -H "Authorization: Bearer $HA_KEY" \
  -d from=2026-12-01 -d to=2026-12-31 --data-urlencode "category=авто"
```

## Endpoints

| Path | Methods | Notes |
|---|---|---|
| `/expenses` | GET, POST | GET: newest first, `limit` (1–200, default 50), `cursor` = previous `nextCursor` |
| `/expenses/:id` | GET, PATCH, DELETE | PATCH changes only the given fields |
| `/incomes` | GET, POST | GET: `limit`, `cursor` |
| `/dictionaries` | GET | categories, counterparties, banks, projects, income sources |
| `/vehicles` | GET | |
| `/vehicles/:id/records` | GET, POST | GET: `status=done\|open\|planned` |
| `/records/:id` | GET, PATCH | includes the linked expenses |

GET needs any key; the other methods need a **read & write** key.

**Expense fields**

| Field | Required in POST | Default |
|---|---|---|
| `description`, `amount` (₽), `category`, `counterparty` | yes | |
| `date` (`YYYY-MM-DD`) | | today (UTC) |
| `bank` | if no default bank is set | the default bank |
| `coefficient` (0–1) | | 1 |
| `project` | | none |
| `record` (garage record id) | | none |

`null` clears `project` and `record`. Filters for GET: `from`, `to`, `q`, `amountMin`, `amountMax`,
`category` (with sub-categories), `counterparty`, `bank`, `project` (or `none`), `coefMin`, `coefMax`.

**Income fields**: `description`, `source`, `amount` (required), `date`, `currency` (`RUB` default,
`USD`, `UZS`), `rate` (₽ per unit, required unless RUB), `taxRate` (%), `comment`.

**Garage record fields**: `title` (required in POST), `status`, `date`, `mileage`, `partsCost`,
`laborCost`, `total` (default parts + labour), `counterparty`, `comment`.
`status`: `done` (default), `open` = a problem that is not fixed, `planned` = service to do.
`PATCH {"status":"done"}` marks it done today; for an `open` record the original date is kept in
`noticedDate`.

Dictionary values are given by **id or name** (any case) and must already exist (Admin adds new ones).

## Errors

`{ "error": "…" }` with 400 (bad or unknown field/parameter), 401 (no, wrong, revoked or expired key),
403 (read-only key), 404, 500. There is no duplicate protection: if a POST timed out, check with GET
before sending it again.
