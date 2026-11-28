# Agents

See [.agents/README.md](.agents/README.md) for repo rules, layout and decision records.

## UI: mobile first

The app is used mostly on a phone (installed as a PWA). Design every screen for a ~390px-wide
touch screen first, then enhance for larger screens:

- Write base Tailwind classes for mobile; add `sm:` / `md:` / `lg:` only to widen layouts.
- One-column forms on mobile; large tap targets (buttons/inputs ≥ 40px tall); no hover-only actions.
- Tables must stay readable without horizontal scrolling of the whole page: show the key columns,
  move secondary data under the main text (badges) or hide it below `md:`.
- Primary actions (e.g. "Add expense") reachable without scrolling far; numeric inputs use
  `inputMode="decimal"`.
- Check every UI change at phone width (and in dark mode) before finishing.

## Vehicle icons (rule)

Every vehicle in the garage has a **cartoon-style icon stylized from its real model** (same make,
body type, characteristic details and color), stored as SVG in `vehicles.icon`:

- Real vehicles: add an `IconSpec` to `REAL_VEHICLE_ICONS` in `packages/db/src/vehicle-icons.ts`
  (body: suv / sedan / hatch / wagon / naked-bike, paint color, model details) and a migration that
  sets `vehicles.icon` for that vehicle name (see `20261128000800_vehicle_icons`).
- If the generator can't express a model's look, extend it (new body or detail) — keep the shared
  style: side view facing right, thick dark outlines, oversized wheels, no background.
- Icons are rendered only as `<img src="data:image/svg+xml,…">` (`svgDataUri`), never inlined, so a
  stored SVG can't run scripts. Vehicles without an icon fall back to `defaultVehicleIcon(kind)`.
- Dev-seed vehicles get icons too (`scripts/seed-dev.ts`).

## Overview widgets

Each widget has its own endpoint `/api/widgets/<id>`; follow the `add-overview-widget` skill.
