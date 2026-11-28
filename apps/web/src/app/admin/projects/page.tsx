import Link from 'next/link';
import { revalidatePath } from 'next/cache';
import { prisma } from '@homeaccounting/db';
import { CheckCircle2, ChevronRight, RotateCcw } from 'lucide-react';
import { requireUser } from '@/auth';
import { nextProjectColor, projectColor } from '@/lib/colors';
import { SubmitButton } from '@/components/submit-button';
import { TreeSelect } from '@/components/TreeSelect';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { buildTree, flatten, subtreeIds, validParent } from '@/lib/tree';
import { cn } from '@/lib/utils';

export const dynamic = 'force-dynamic';

const optId = (v: FormDataEntryValue | null) => (v ? Number(v) : null);

async function createProject(form: FormData) {
  'use server';
  await requireUser();
  const name = String(form.get('name') ?? '').trim();
  if (!name) return;
  await prisma.project.create({
    data: {
      name,
      description: String(form.get('description') ?? '').trim() || null,
      parentId: optId(form.get('parentId')),
      // generated: least-used palette color
      color: nextProjectColor(
        (await prisma.project.findMany({ select: { color: true } })).map(
          (p) => p.color,
        ),
      ),
    },
  });
  revalidatePath('/admin/projects');
}

async function updateProject(form: FormData) {
  'use server';
  await requireUser();
  const id = Number(form.get('id'));
  const parentId = optId(form.get('parentId'));
  const all = await prisma.project.findMany({
    select: { id: true, name: true, parentId: true },
  });
  if (!validParent(all, id, parentId))
    throw new Error('A project cannot be its own descendant');
  await prisma.project.update({
    where: { id },
    data: {
      name: String(form.get('name')).trim(),
      description: String(form.get('description') ?? '').trim() || null,
      parentId,
      ...(/^#[0-9a-f]{6}$/i.test(String(form.get('color')))
        ? { color: String(form.get('color')) }
        : {}),
    },
  });
  revalidatePath('/admin/projects');
}

async function toggleFinished(form: FormData) {
  'use server';
  await requireUser();
  const id = Number(form.get('id'));
  const p = await prisma.project.findUniqueOrThrow({ where: { id } });
  await prisma.project.update({
    where: { id },
    data: { finishedAt: p.finishedAt ? null : new Date() },
  });
  revalidatePath('/admin/projects');
}

export default async function ProjectsPage({
  searchParams,
}: {
  searchParams: Promise<{ show?: string }>;
}) {
  await requireUser();
  const showFinished = (await searchParams).show === 'all';
  const projects = await prisma.project.findMany({
    include: { _count: { select: { expenses: true } } },
  });
  const roots = buildTree(projects);
  const visible = flatten(roots).filter((p) => showFinished || !p.finishedAt);
  const finishedCount = projects.filter((p) => p.finishedAt).length;

  return (
    <>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2 text-sm text-muted-foreground">
        <span>
          {projects.length - finishedCount} active · {finishedCount} finished
          (archived) · the color is used on expense badges
        </span>
        <Link
          className="underline"
          href={showFinished ? '/admin/projects' : '/admin/projects?show=all'}
        >
          {showFinished ? 'Hide finished' : 'Show finished'}
        </Link>
      </div>
      <Card className="mb-6">
        <CardHeader>
          <CardTitle>New project</CardTitle>
        </CardHeader>
        <CardContent>
          <form
            action={createProject}
            className="grid gap-3 sm:grid-cols-[1fr_1fr_1fr_auto]"
          >
            <Input name="name" placeholder="Name" required />
            <Input name="description" placeholder="Description (optional)" />
            <TreeSelect name="parentId" roots={roots} placeholder="Top level" />
            <SubmitButton>Create</SubmitButton>
          </form>
        </CardContent>
      </Card>

      <Card className="gap-0 py-0">
        {visible.map((p) => (
          <details key={p.id} className="group border-b last:border-b-0">
            <summary
              className={cn(
                'flex cursor-pointer list-none items-center gap-2 px-4 py-3 hover:bg-muted/50',
                p.finishedAt && 'text-muted-foreground',
              )}
            >
              <span style={{ width: p.depth * 20 }} className="shrink-0" />
              <ChevronRight className="size-4 shrink-0 text-muted-foreground transition-transform group-open:rotate-90" />
              <span
                className="size-3 shrink-0 rounded-full"
                style={{ background: projectColor(p) }}
              />
              <span className={cn('truncate', p.depth === 0 && 'font-medium')}>
                {p.name}
              </span>
              {p.description && (
                <span className="hidden truncate text-sm text-muted-foreground md:inline">
                  — {p.description}
                </span>
              )}
              <span className="ml-auto flex shrink-0 items-center gap-2">
                {p.finishedAt && <Badge variant="outline">finished</Badge>}
                <Link
                  href={`/reports/projects/${p.id}`}
                  className="text-sm text-muted-foreground tabular-nums hover:underline"
                  title="Expenses directly on this project"
                >
                  {p._count.expenses}
                </Link>
              </span>
            </summary>
            <div
              className="flex flex-col gap-3 bg-muted/30 px-4 py-3 sm:flex-row sm:items-center"
              style={{ paddingLeft: 16 + p.depth * 20 }}
            >
              <form
                action={updateProject}
                className="grid flex-1 gap-2 sm:grid-cols-[1fr_auto_1fr_1fr_auto]"
              >
                <input type="hidden" name="id" value={p.id} />
                <Input
                  name="name"
                  defaultValue={p.name}
                  required
                  aria-label="Name"
                />
                <input
                  type="color"
                  name="color"
                  defaultValue={projectColor(p)}
                  aria-label="Badge color"
                  className="h-8 w-full cursor-pointer rounded-lg border bg-transparent p-0.5 sm:w-12"
                />
                <Input
                  name="description"
                  defaultValue={p.description ?? ''}
                  placeholder="Description"
                  aria-label="Description"
                />
                <TreeSelect
                  name="parentId"
                  roots={roots}
                  placeholder="Top level"
                  defaultValue={p.parentId}
                  exclude={subtreeIds(projects, p.id)}
                />
                <SubmitButton size="sm" variant="secondary">
                  Save
                </SubmitButton>
              </form>
              <form action={toggleFinished}>
                <input type="hidden" name="id" value={p.id} />
                <SubmitButton size="sm" variant="outline">
                  {p.finishedAt ? (
                    <>
                      <RotateCcw /> Reopen
                    </>
                  ) : (
                    <>
                      <CheckCircle2 /> Finish
                    </>
                  )}
                </SubmitButton>
              </form>
            </div>
          </details>
        ))}
        {!visible.length && (
          <p className="p-6 text-sm text-muted-foreground">No projects yet.</p>
        )}
      </Card>
    </>
  );
}
