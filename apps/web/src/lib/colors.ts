/**
 * Soft badge colors for projects and income sources: a large hardcoded palette of smooth pastels.
 * New entries get a random one; in Admin a click on the swatch switches to another random color.
 * Badges use the color as a fill with dark ink text, so every palette entry stays readable.
 */
export const SOFT_PALETTE = [
  '#fca5a5',
  '#fdba74',
  '#fcd34d',
  '#fde68a',
  '#bef264',
  '#86efac',
  '#6ee7b7',
  '#5eead4',
  '#67e8f9',
  '#7dd3fc',
  '#93c5fd',
  '#a5b4fc',
  '#c4b5fd',
  '#d8b4fe',
  '#f0abfc',
  '#f9a8d4',
  '#fda4af',
  '#fecaca',
  '#fed7aa',
  '#fef08a',
  '#d9f99d',
  '#bbf7d0',
  '#a7f3d0',
  '#99f6e4',
  '#a5f3fc',
  '#bae6fd',
  '#bfdbfe',
  '#c7d2fe',
  '#ddd6fe',
  '#e9d5ff',
  '#f5d0fe',
  '#fbcfe8',
  '#e7c9a9',
  '#d6c7b0',
  '#c9d6b8',
  '#b8d6cf',
  '#b9c9de',
  '#cdbfe0',
  '#e0bfd0',
  '#d4d4c4',
] as const;

/** @deprecated kept for the color backfill of migration 20261128000600 */
export const PROJECT_PALETTE = SOFT_PALETTE;

/** Random palette color, different from `current` (for "click to change"). */
export function randomColor(current?: string | null) {
  const pool = SOFT_PALETTE.filter((c) => c !== current?.toLowerCase());
  return pool[Math.floor(Math.random() * pool.length)];
}

/** Color for a project/source; entries created by imports may not have one yet. */
export const projectColor = (p: { id: number; color: string | null }) =>
  p.color ?? SOFT_PALETTE[p.id % SOFT_PALETTE.length];

/** Badge: soft color fill + dark ink — readable in light and dark mode for every palette entry. */
export const badgeStyle = (hex: string) => ({
  backgroundColor: hex,
  borderColor: 'transparent',
  color: '#1f2937',
});
