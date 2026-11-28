export type Node = { id: number; name: string; parentId: number | null };
export type TreeNode<T extends Node> = T & {
  children: TreeNode<T>[];
  depth: number;
};

/** Builds a forest from a flat list. Orphans (missing parent) become roots. */
export function buildTree<T extends Node>(
  items: T[],
  sort?: (a: TreeNode<T>, b: TreeNode<T>) => number,
): TreeNode<T>[] {
  const byId = new Map<number, TreeNode<T>>(
    items.map((i) => [i.id, { ...i, children: [], depth: 0 }]),
  );
  const roots: TreeNode<T>[] = [];
  for (const n of byId.values()) {
    const p = n.parentId != null ? byId.get(n.parentId) : undefined;
    (p ? p.children : roots).push(n);
  }
  const cmp = sort ?? ((a, b) => a.name.localeCompare(b.name, 'ru'));
  const walk = (list: TreeNode<T>[], depth: number) => {
    list.sort(cmp);
    for (const n of list) {
      n.depth = depth;
      walk(n.children, depth + 1);
    }
  };
  walk(roots, 0);
  return roots;
}

/** Depth-first flattening, for indented <select> options and tables. */
export function flatten<T extends Node>(roots: TreeNode<T>[]): TreeNode<T>[] {
  const out: TreeNode<T>[] = [];
  const walk = (l: TreeNode<T>[]) =>
    l.forEach((n) => {
      out.push(n);
      walk(n.children);
    });
  walk(roots);
  return out;
}

/** ids of a node and all its descendants */
export function subtreeIds(items: Node[], rootId: number): Set<number> {
  const kids = new Map<number, number[]>();
  for (const i of items)
    if (i.parentId != null)
      kids.set(i.parentId, [...(kids.get(i.parentId) ?? []), i.id]);
  const ids = new Set<number>();
  const stack = [rootId];
  while (stack.length) {
    const id = stack.pop()!;
    if (ids.has(id)) continue;
    ids.add(id);
    stack.push(...(kids.get(id) ?? []));
  }
  return ids;
}

/** Rejects parents that would create a cycle. */
export function validParent(
  items: Node[],
  id: number,
  parentId: number | null,
) {
  return parentId == null || !subtreeIds(items, id).has(parentId);
}

export const indent = (depth: number) =>
  '   '.repeat(depth) + (depth ? '└ ' : '');
