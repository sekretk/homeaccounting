# HTTP API (`/api/v1`)

For scripts, phone shortcuts and assistants. Why it is built this way:
decisions [0006](../.agents/decisions/0006-personal-api-keys.md) and
[0008](../.agents/decisions/0008-api-reports-scopes-idempotency.md).

## Key

Create one in the app: **Account → API keys** (tap your email in the menu). The key is shown once.
Use one key per tool, with the lowest access that does the job. Revoking works immediately.

| Access | Can do |
|---|---|
| Read only | every GET, including reports |
| Read & add | also create expenses, incomes and garage records, add investment money and refresh the portfolio; can't change or delete anything |
| Full access | also change, delete, and manage dictionaries |

```bash
export HA_KEY=ha_…
export HA=https://homeaccounting.boysthings.top/api/v1

# what names can I use?
curl -H "Authorization: Bearer $HA_KEY" $HA/dictionaries

# add an expense; safe to repeat with the same Idempotency-Key
curl $HA/expenses -H "Authorization: Bearer $HA_KEY" -H "Content-Type: application/json" \
  -H "Idempotency-Key: 2027-01-01-oil-4200" \
  -d '{"description":"Oil","amount":4200,"category":"car","counterparty":"Garage Ltd","record":12}'

# filters; let curl encode non-Latin names
curl -G $HA/expenses -H "Authorization: Bearer $HA_KEY" \
  -d from=2026-12-01 -d to=2026-12-31 --data-urlencode "category=авто"

# spending per month and top-level category
curl "$HA/reports/expenses?from=2026-01-01&groupBy=month,topCategory" -H "Authorization: Bearer $HA_KEY"
```

## Endpoints

| Path | Methods | Notes |
|---|---|---|
| `/expenses` | GET, POST | GET: newest first, `limit` (1–200, default 50), `cursor` = previous `nextCursor` |
| `/expenses/:id` | GET, PATCH, DELETE | PATCH changes only the given fields |
| `/incomes` | GET, POST | GET: `from`, `to`, `q`, `source`, `limit`, `cursor` |
| `/incomes/:id` | GET, PATCH, DELETE | the ruble value and tax are recomputed |
| `/reports/expenses` | GET | expense filters + `groupBy` |
| `/reports/incomes` | GET | income filters + `groupBy` |
| `/reports/balance` | GET | `from`, `to`; income − expenses, in total and per month |
| `/reports/vehicles` | GET | service totals, cost per month / km, not fixed and planned counts |
| `/investments` | GET | ИИС vs prepaying the mortgage: current figures, positions, settings, months |
| `/investments/months` | POST | adds to the month: `month` (`YYYY-MM`, default current), `paidIn`, `dividends`, `note` |
| `/investments/refresh` | POST | fetch the portfolio from T-Invest now and record it; no body, up to 30 s |
| `/investments/settings` | PATCH | `mortgageRate` (% per year), `taxRefunds` (total) |
| `/dictionaries` | GET | active categories, counterparties, banks, projects, income sources |
| `/dictionaries/:kind` | POST | kind: `categories`, `projects`, `counterparties`, `banks`, `sources` |
| `/dictionaries/:kind/:id` | PATCH | rename, move, archive / restore |
| `/vehicles` | GET | |
| `/vehicles/:id/records` | GET, POST | GET: `status=done\|open\|planned` |
| `/records/:id` | GET, PATCH, DELETE | includes the linked expenses; deleting keeps them |

GET needs any key, POST **read & add** (dictionaries: **full access**), PATCH and DELETE **full access**.

**Reports** cover all matching rows, not a page. `groupBy` takes one or two of `month`, `year`,
`category`, `topCategory` (sub-categories rolled up), `counterparty`, `bank`, `project` for expenses;
`month`, `year`, `source`, `currency` for incomes. Without it you get only the totals. In expense
reports `sumAdjusted` (amount × coefficient) is the household's share, the figure the app shows in its
totals; `sum` is what was paid. Periods are sorted oldest first, other groups largest first.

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

Dictionary values are given by **id or name** (any case) and must already exist: an unknown name is an
error, never a new entry.

**Dictionary fields**: `name`, `parent` (categories and projects, two levels; `null` = top level),
`archived` (`true` / `false`, PATCH only; for projects it means finished). Archived entries stay on
existing data but can't be used for new entries. There is no delete.

**Investments**: `surplus` = portfolio − paid in + tax refunds − interest saved + dividends; in `months` it is
the value recorded by the last update of that month. Months follow Moscow time. A negative `paidIn` or
`dividends` corrects a mistake and needs **full access**. If T-Invest can't be reached, a refresh answers 502
and `lastError` tells why.

## Retries

Send an `Idempotency-Key` header (any text up to 200 characters, one per entry you mean to create)
with every POST. Repeating the request with the same key within 30 days returns the first answer with
`Idempotent-Replayed: true` instead of creating a duplicate. Without the header every POST creates.

## Errors

`{ "error": "…" }` with 400 (bad or unknown field/parameter), 401 (no, wrong, revoked or expired key),
403 (the key's access is too low), 404, 409 (the name exists already, or a request with this
Idempotency-Key is running or was interrupted: check with GET), 422 (Idempotency-Key reused for other
data), 500, 502 (T-Invest failed).

## MCP

AI apps that speak the Model Context Protocol can connect to `https://homeaccounting.boysthings.top/api/mcp`
(Streamable HTTP) with the same keys. The app must let you set a header; apps that only offer an OAuth
sign-in can't connect. Why it is built this way: [0010](../.agents/decisions/0010-mcp-server.md).

Claude Code (`--scope user` = in all projects; the key is saved in Claude Code's config file):

```bash
claude mcp add --scope user --transport http homeaccounting https://homeaccounting.boysthings.top/api/mcp \
  --header "Authorization: Bearer $HA_KEY"
```

Apps configured with a JSON file usually take something like this; the exact field names differ:

```json
{
  "mcpServers": {
    "homeaccounting": {
      "type": "http",
      "url": "https://homeaccounting.boysthings.top/api/mcp",
      "headers": { "Authorization": "Bearer ha_…" }
    }
  }
}
```

| Access | Tools |
|---|---|
| Read only | `list_names`, `list_expenses`, `get_expense`, `list_incomes`, `get_income`, `list_vehicles`, `list_garage_records`, `get_garage_record`, `report_expenses`, `report_incomes`, `report_balance`, `report_vehicles`, `report_investments` |
| Read & add | also `add_expense`, `add_income`, `add_garage_record`, `add_investment_money`, `refresh_investments` |
| Full access | also `update_expense`, `delete_expense`, `update_income`, `delete_income`, `update_garage_record`, `delete_garage_record`, `add_name`, `update_name`, `update_investment_settings` |

An app sees only the tools its key allows. Fields mean the same as above. The `add_…` tools for entries
and investment money require a `requestKey`, which works like `Idempotency-Key`. Tools that change or delete are marked as
destructive, so the app can ask first; give a key full access only if you want that.
