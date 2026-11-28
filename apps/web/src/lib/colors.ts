/** Project badge palette. Keep in sync with the backfill in migration 20261128000600_project_color. */
export const PROJECT_PALETTE = [
  '#2563eb',
  '#16a34a',
  '#db2777',
  '#ea580c',
  '#7c3aed',
  '#0891b2',
  '#ca8a04',
  '#dc2626',
  '#4f46e5',
  '#059669',
  '#c026d3',
  '#65a30d',
] as const;

/** Least-used palette color (ties → palette order), for a new project. */
export function nextProjectColor(used: (string | null)[]) {
  const counts = new Map<string, number>(PROJECT_PALETTE.map((c) => [c, 0]));
  for (const c of used)
    if (c && counts.has(c)) counts.set(c, counts.get(c)! + 1);
  return [...counts.entries()].sort((a, b) => a[1] - b[1])[0][0];
}

/** Color for a project; projects created by imports may not have one yet. */
export const projectColor = (p: { id: number; color: string | null }) =>
  p.color ?? PROJECT_PALETTE[p.id % PROJECT_PALETTE.length];

/** Inline style for a colored badge (tinted background, readable in light and dark). */
export const badgeStyle = (hex: string) => ({
  backgroundColor: `${hex}1f`,
  borderColor: `${hex}66`,
  color: hex,
});
