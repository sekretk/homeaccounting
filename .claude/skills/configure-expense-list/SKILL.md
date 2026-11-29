---
name: configure-expense-list
description: Change how many expenses/incomes load per chunk (infinite scroll, default 50) or how picker suggestions are ranked (last 100 for quick chips, last 200 for ordering). Use when asked to show more/fewer rows per load, change the page size, or tune category/counterparty/bank/project/source suggestions.
---

# Configure the expense list and suggestions

All knobs live in one file: `apps/web/src/lib/config.ts`. They are plain constants (no env vars):
change the number, run the checks, open a PR — merging deploys it.

| Constant | Default | What it controls |
|---|---|---|
| `EXPENSES_PAGE_SIZE` | `50` | Rows rendered first on **Expenses** and **Incomes**, and rows fetched each time the user scrolls near the bottom (`/api/expenses`, `/api/incomes`). |
| `SUGGEST_TOP_WINDOW` | `100` | The quick-pick chips under Category / Counterparty are the most used entries among the last N expenses. |
| `SUGGEST_TOP_COUNT` | `12` | Max quick-pick chips; they show in one full-width row, as many as fit. |
| `SUGGEST_SORT_WINDOW` | `200` | Every picker (category, counterparty, bank, project, income source) is sorted by how often each entry was used in the last N expenses (incomes for sources), then alphabetically. |

## Steps

1. Edit the constant in `apps/web/src/lib/config.ts`. Keep the doc comment accurate.
2. Sanity limits:
   - `EXPENSES_PAGE_SIZE`: 20–200. Smaller makes the list feel jumpy on fast scroll; larger slows the
     first render on phones (each row is a client component). The first chunk is rendered on the server.
   - Windows: the suggest API runs a `LIMIT N` subquery on every picker load — keep them ≤ 1000.
3. Check: `npm run typecheck && npm run build`, then `npm run dev` and on `/expenses`:
   - the first chunk shows N rows (count them or check `/api/expenses` → `rows.length`);
   - scrolling to the bottom loads the next chunk ("Scroll for more" disappears at the end);
   - the pickers' order and chips look right (`/api/suggest?kind=category` returns `options` + `top`).
4. Commit, push, open a PR. Auto-merge + release deploys it (no migration needed).

## Where it is used

- `apps/web/src/lib/expenses/query.ts` and `apps/web/src/lib/incomes/query.ts` — `expensePage` / `incomePage`
- `apps/web/src/hooks/use-infinite-list.ts` — the client loads chunks with the API's cursor; it does not
  know the size, so only `config.ts` needs to change
- `apps/web/src/app/api/suggest/route.ts` — suggestion windows

Mobile first (see `AGENTS.md`): verify at phone width after changing the page size.
