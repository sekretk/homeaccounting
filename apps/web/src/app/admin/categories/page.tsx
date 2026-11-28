import { revalidatePath } from 'next/cache';
import { prisma } from '@homeaccounting/db';
import { ChevronRight } from 'lucide-react';
import { requireUser } from '@/auth';
import { SubmitButton } from '@/components/submit-button';
import { TreeSelect } from '@/components/TreeSelect';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { buildTree, flatten, subtreeIds, validParent } from '@/lib/tree';
import { cn } from '@/lib/utils';

export const dynamic = 'force-dynamic';

const optId = (v: FormDataEntryValue | null) => (v ? Number(v) : null);

async function createCategory(form: FormData) {
  'use server';
  await requireUser();
  const name = String(form.get('name') ?? '').trim();
  if (!name) return;
  await prisma.category.create({
    data: { name, parentId: optId(form.get('parentId')) },
  });
  revalidatePath('/admin/categories');
}

async function updateCategory(form: FormData) {
  'use server';
  await requireUser();
  const id = Number(form.get('id'));
  const parentId = optId(form.get('parentId'));
  const all = await prisma.category.findMany({
    select: { id: true, name: true, parentId: true },
  });
  if (!validParent(all, id, parentId))
    throw new Error('A category cannot be its own descendant');
  await prisma.category.update({
    where: { id },
    data: {
      name: String(form.get('name')).trim(),
      parentId,
      archived: form.get('archived') === 'on',
    },
  });
  revalidatePath('/admin/categories');
}

export default async function CategoriesPage() {
  await requireUser();
  const categories = await prisma.category.findMany({
    include: { _count: { select: { expenses: true } } },
  });
  const roots = buildTree(categories);

  return (
    <>
      <p className="mb-3 text-sm text-muted-foreground">
        {categories.length} categories · group them by choosing a parent;
        archived ones can’t be picked for new expenses
      </p>
      <Card className="mb-6">
        <CardHeader>
          <CardTitle>New category</CardTitle>
        </CardHeader>
        <CardContent>
          <form
            action={createCategory}
            className="grid gap-3 sm:grid-cols-[1fr_1fr_auto]"
          >
            <Input name="name" placeholder="Name" required />
            <TreeSelect name="parentId" roots={roots} placeholder="Top level" />
            <SubmitButton>Create</SubmitButton>
          </form>
        </CardContent>
      </Card>

      <Card className="gap-0 py-0">
        {flatten(roots).map((c) => (
          <details key={c.id} className="group border-b last:border-b-0">
            <summary
              className={cn(
                'flex cursor-pointer list-none items-center gap-2 px-4 py-2.5 hover:bg-muted/50',
                c.archived && 'text-muted-foreground',
              )}
            >
              <span style={{ width: c.depth * 20 }} className="shrink-0" />
              <ChevronRight className="size-4 shrink-0 text-muted-foreground transition-transform group-open:rotate-90" />
              <span className={cn('truncate', c.depth === 0 && 'font-medium')}>
                {c.name}
              </span>
              <span className="ml-auto flex shrink-0 items-center gap-2">
                {c.archived && <Badge variant="outline">archived</Badge>}
                <span className="text-sm text-muted-foreground tabular-nums">
                  {c._count.expenses}
                </span>
              </span>
            </summary>
            <form
              action={updateCategory}
              className="grid gap-2 bg-muted/30 px-4 py-3 sm:grid-cols-[1fr_1fr_auto_auto] sm:items-center"
              style={{ paddingLeft: 16 + c.depth * 20 }}
            >
              <input type="hidden" name="id" value={c.id} />
              <Input
                name="name"
                defaultValue={c.name}
                required
                aria-label="Name"
              />
              <TreeSelect
                name="parentId"
                roots={roots}
                placeholder="Top level"
                defaultValue={c.parentId}
                exclude={subtreeIds(categories, c.id)}
              />
              <Label className="flex items-center gap-2 text-sm font-normal">
                <input
                  type="checkbox"
                  name="archived"
                  defaultChecked={c.archived}
                  className="size-4 accent-primary"
                />{' '}
                archived
              </Label>
              <SubmitButton size="sm" variant="secondary">
                Save
              </SubmitButton>
            </form>
          </details>
        ))}
      </Card>
    </>
  );
}
