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
