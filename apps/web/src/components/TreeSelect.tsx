import { NativeSelect } from '@/components/ui/native-select';
import { flatten, indent, type Node, type TreeNode } from '@/lib/tree';

export function TreeSelect<T extends Node>({
  name,
  roots,
  placeholder,
  defaultValue,
  exclude,
  className,
}: {
  name: string;
  roots: TreeNode<T>[];
  placeholder: string;
  defaultValue?: number | null;
  exclude?: Set<number>;
  className?: string;
}) {
  return (
    <NativeSelect
      name={name}
      defaultValue={defaultValue ?? ''}
      className={className}
      aria-label={placeholder}
    >
      <option value="">{placeholder}</option>
      {flatten(roots)
        .filter((n) => !exclude?.has(n.id))
        .map((n) => (
          <option key={n.id} value={n.id}>
            {indent(n.depth) + n.name}
          </option>
        ))}
    </NativeSelect>
  );
}
