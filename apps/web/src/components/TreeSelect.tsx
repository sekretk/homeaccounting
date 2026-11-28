import { flatten, indent, type Node, type TreeNode } from '@/lib/tree';

export function TreeSelect<T extends Node>({
  name,
  roots,
  placeholder,
  defaultValue,
  exclude,
}: {
  name: string;
  roots: TreeNode<T>[];
  placeholder: string;
  defaultValue?: number | null;
  exclude?: Set<number>;
}) {
  return (
    <select name={name} defaultValue={defaultValue ?? ''}>
      <option value="">{placeholder}</option>
      {flatten(roots)
        .filter((n) => !exclude?.has(n.id))
        .map((n) => (
          <option key={n.id} value={n.id}>
            {indent(n.depth) + n.name}
          </option>
        ))}
    </select>
  );
}
