---
name: add-overview-widget
description: Add a new widget to the Overview page (each widget has its own data loader, its own API endpoint /api/widgets/<id>, and a client view). Use when asked for a new overview card, KPI, stat tile or chart on the dashboard/overview.
---

# Add an Overview widget

Every widget is self-contained: **data loader → its own API endpoint → client view**, registered in
one list. Widgets load independently (one slow or failing widget never blocks the others).

```
apps/web/src/widgets/<id>/data.ts        server: load<Id>() + exported response type
apps/web/src/widgets/<id>/widget.tsx     client: fetches /api/widgets/<id>, renders inside <WidgetFrame>
apps/web/src/app/api/widgets/<id>/route.ts   export const GET = widgetRoute(load<Id>)
apps/web/src/widgets/registry.tsx        add { id, span, Component } in display order
```

## Steps

1. **Pick the form first** (load the `dataviz` skill): one number → stat tile (see `avg-income`);
   change over time → line (`expenses-2y`); parts of a total over time → stacked area
   (`categories-2y`); few discrete values → bars (`spending-6m`); a list → rows (`active-projects`).
2. **Data** — `widgets/<id>/data.ts`:
   ```ts
   import { prisma } from '@homeaccounting/db';
   import { monthStart, monthKey } from '@/lib/widgets/route';
   export type MyWidget = { /* JSON-serializable only: numbers, strings, arrays */ };
   export async function loadMyWidget(): Promise<MyWidget> { /* aggregate in SQL, not in JS loops over all rows */ }
   ```
   Conventions: amounts are rubles; say in the widget description whether they are
   coefficient-adjusted (`amount * coefficient`); months via `monthStart(offset)` (UTC month starts).
3. **Endpoint** — `app/api/widgets/<id>/route.ts`:
   ```ts
   import { widgetRoute } from '@/lib/widgets/route';
   import { loadMyWidget } from '@/widgets/<id>/data';
   export const GET = widgetRoute(loadMyWidget); // auth + allowlist + JSON + no-store
   ```
4. **View** — `widgets/<id>/widget.tsx` (`'use client'`):
   ```tsx
   const { data, error } = useWidget<MyWidget>('/api/widgets/<id>');
   return <WidgetFrame title="…" description="…" loading={!data && !error} error={error}>…</WidgetFrame>;
   ```
   Import only the **type** from `./data` (never runtime code — it pulls Prisma into the browser).
   Charts: `components/charts/line-chart.tsx`, `stacked-area.tsx`; colors from CSS vars
   `--series-1..8` in fixed order and `--series-other` (validated palette, light + dark). Never more
   than 8 series — fold the rest into "Other". Provide a table view (`DataTable`) for charts.
5. **Register** it in `widgets/registry.tsx`: `span` 1 (stat/list), 2 (time series), 3 (full width).
6. **Check**: `npm run typecheck && npm run build`; `npm run dev`, sign in (`admin`/`admin`),
   open `/` at phone width (mobile first, `AGENTS.md`) and desktop, light and dark; `curl` the
   endpoint signed out → 401.

## Don'ts

- No shared "mega endpoint": one widget = one endpoint.
- No dual y-axes; no rainbow/cycled colors; no color-only identity (legend or labels).
- Don't fetch in the server page — widgets load client-side so the page renders immediately.
