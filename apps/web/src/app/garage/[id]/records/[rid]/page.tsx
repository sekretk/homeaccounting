import Link from 'next/link';
import { notFound } from 'next/navigation';
import { prisma } from '@homeaccounting/db';
import {
  Check,
  ChevronLeft,
  Link2,
  Search,
  Trash2,
  Unlink,
} from 'lucide-react';
import { requireUser } from '@/auth';
import { PageHeader } from '@/components/app-shell';
import { SubmitButton } from '@/components/submit-button';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { day, rub, rubExact } from '@/lib/format';
import { RECORD_STATUS_LABEL, recordStatus } from '@/lib/records-shared';
import {
  completeIncident,
  deleteIncident,
  linkExpense,
  unlinkExpense,
} from '../../../actions';
import { IncidentForm } from '../../../incident-form';

export const dynamic = 'force-dynamic';

const STATUS_BADGE = {
  done: 'default',
  open: 'destructive',
  planned: 'secondary',
} as const;
const DAY = 24 * 60 * 60 * 1000;

export default async function IncidentPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string; rid: string }>;
  searchParams: Promise<{ q?: string; days?: string }>;
}) {
  await requireUser();
  const { id, rid } = await params;
  const vehicleId = Number(id);
  const incident = await prisma.vehicleIncident.findFirst({
    where: { id: Number(rid), vehicleId },
    include: {
      vehicle: true,
      expenses: { include: { category: true }, orderBy: { date: 'asc' } },
    },
  });
  if (!incident) notFound();
  const status = recordStatus(incident.status);

  // Candidates to link: around the incident date (default ±30 days) and/or matching text.
  const sp = await searchParams;
  const days = Math.min(365, Math.max(1, Number(sp.days) || 30));
  const q = sp.q?.trim();
  const center = incident.date ?? new Date();
  const candidates = await prisma.expense.findMany({
    where: {
      incidentId: null,
      date: {
        gte: new Date(center.getTime() - days * DAY),
        lte: new Date(center.getTime() + days * DAY),
      },
      ...(q
        ? { description: { contains: q, mode: 'insensitive' as const } }
        : {}),
    },
    include: { category: true },
    orderBy: { date: 'asc' },
    take: 50,
  });
  const linkedTotal = incident.expenses.reduce(
    (s, e) => s + Number(e.amount) * Number(e.coefficient),
    0,
  );
  const hidden = (
    <>
      <input type="hidden" name="incidentId" value={incident.id} />
      <input type="hidden" name="vehicleId" value={vehicleId} />
    </>
  );

  return (
    <>
      <Button asChild variant="ghost" size="sm" className="-ml-2 mb-2">
        <Link href={`/garage/${vehicleId}`}>
          <ChevronLeft /> {incident.vehicle.name}
        </Link>
      </Button>
      <PageHeader
        title={incident.title}
        description={
          <span className="flex flex-wrap items-center gap-2">
            <Badge variant={STATUS_BADGE[status]}>
              {RECORD_STATUS_LABEL[status]}
            </Badge>
            {incident.date && status === 'open' && 'noticed '}
            {incident.date && status === 'planned' && 'due '}
            {day(incident.date)}
            {incident.noticedDate && ` · noticed ${day(incident.noticedDate)}`}
            {incident.mileage
              ? ` · ${incident.mileage.toLocaleString('en-US')} km`
              : ''}
            {incident.total != null && ` · logged ${rub(incident.total)}`}
          </span>
        }
        actions={
          status !== 'done' && (
            <form action={completeIncident}>
              <input type="hidden" name="id" value={incident.id} />
              <SubmitButton className="h-10 md:h-8">
                <Check /> {status === 'open' ? 'Fixed today' : 'Done today'}
              </SubmitButton>
            </form>
          )
        }
      />

      <Card className="mb-6">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Link2 className="size-4" /> Linked expenses
          </CardTitle>
          <CardDescription>
            {incident.expenses.length} expenses · {rub(linkedTotal)}
          </CardDescription>
        </CardHeader>
        <CardContent className="grid gap-0 p-0">
          {incident.expenses.map((e) => (
            <div
              key={e.id}
              className="flex items-center gap-3 border-t px-4 py-2"
            >
              <div className="min-w-0 flex-1">
                <div className="truncate">{e.description}</div>
                <div className="text-xs text-muted-foreground">
                  {day(e.date)}
                  {e.category && ` · ${e.category.name}`}
                </div>
              </div>
              <span className="tabular-nums">{rubExact(e.amount)}</span>
              <form action={unlinkExpense}>
                {hidden}
                <input type="hidden" name="expenseId" value={e.id} />
                <Button
                  type="submit"
                  variant="ghost"
                  size="icon"
                  aria-label="Unlink"
                  title="Unlink"
                >
                  <Unlink />
                </Button>
              </form>
            </div>
          ))}
          {!incident.expenses.length && (
            <p className="border-t px-4 py-3 text-sm text-muted-foreground">
              Nothing linked yet.
            </p>
          )}
        </CardContent>
      </Card>

      <Card className="mb-6">
        <CardHeader>
          <CardTitle>Link expenses</CardTitle>
          <CardDescription>
            Unlinked expenses within ±{days} days of{' '}
            {incident.date ? day(incident.date) : 'today'}
            {q ? ` matching “${q}”` : ''}
          </CardDescription>
        </CardHeader>
        <CardContent className="grid gap-3">
          <form className="flex gap-2">
            <Input
              name="q"
              defaultValue={q}
              placeholder="Search description…"
              className="flex-1"
            />
            <Input
              name="days"
              type="number"
              inputMode="numeric"
              defaultValue={days}
              className="w-20"
              aria-label="Days around"
            />
            <Button
              type="submit"
              variant="outline"
              size="icon"
              aria-label="Search"
            >
              <Search />
            </Button>
          </form>
          <div className="-mx-6 grid">
            {candidates.map((e) => (
              <form
                key={e.id}
                action={linkExpense}
                className="flex items-center gap-3 border-t px-6 py-2"
              >
                {hidden}
                <input type="hidden" name="expenseId" value={e.id} />
                <div className="min-w-0 flex-1">
                  <div className="truncate">{e.description}</div>
                  <div className="text-xs text-muted-foreground">
                    {day(e.date)}
                    {e.category && ` · ${e.category.name}`}
                  </div>
                </div>
                <span className="tabular-nums">{rubExact(e.amount)}</span>
                <SubmitButton size="sm" variant="outline">
                  Link
                </SubmitButton>
              </form>
            ))}
            {!candidates.length && (
              <p className="border-t px-6 py-3 text-sm text-muted-foreground">
                No matching expenses.
              </p>
            )}
          </div>
        </CardContent>
      </Card>

      <Card className="mb-6">
        <CardHeader>
          <CardTitle>Edit record</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-4">
          <IncidentForm vehicleId={vehicleId} incident={incident} />
          <form action={deleteIncident}>
            <input type="hidden" name="id" value={incident.id} />
            <SubmitButton
              variant="ghost"
              size="sm"
              className="text-destructive"
            >
              <Trash2 /> Delete record
            </SubmitButton>
          </form>
        </CardContent>
      </Card>
    </>
  );
}
