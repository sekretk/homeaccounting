import { AlertTriangle } from 'lucide-react';
import { prisma } from '@homeaccounting/db';
import { requireUser } from '@/auth';
import { PageHeader } from '@/components/app-shell';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { rub } from '@/lib/format';
import {
  compare,
  ledger,
  moscowMonth,
  moscowTime,
} from '@/lib/investments/calc';
import { loadMonths, loadSettings } from '@/lib/investments/store';
import {
  tinvestConfigured,
  type PortfolioDetails,
} from '@/lib/investments/tinvest';
import { cn } from '@/lib/utils';
import { PortfolioChart, SurplusChart } from './charts';
import { AddForm, SettingsForm, UpdateNow } from './forms';

export const dynamic = 'force-dynamic';

const signed = (n: number) => `${n >= 0 ? '+' : '−'}${rub(Math.abs(n))}`;
const tone = (n: number) =>
  n >= 0 ? 'text-emerald-700 dark:text-emerald-400' : 'text-destructive';
const monthLabel = (key: string) =>
  new Date(`${key}-01T00:00:00Z`).toLocaleDateString('en-US', {
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  });
const money = (v: number, currency: string) =>
  currency === 'rub'
    ? rub(v)
    : `${v.toLocaleString('en-US', { maximumFractionDigits: 2 })} ${currency.toUpperCase()}`;

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <div className="text-muted-foreground">{label}</div>
      <div className="font-medium tabular-nums">{value}</div>
    </div>
  );
}

/** ИИС vs prepaying the mortgage (ADR 0009). */
export default async function InvestmentsPage() {
  await requireUser();
  const [settings, months, snapshots, latest] = await Promise.all([
    loadSettings(),
    loadMonths(),
    prisma.investmentSnapshot.findMany({
      orderBy: { takenAt: 'asc' },
      select: { takenAt: true, portfolio: true, surplus: true },
    }),
    prisma.investmentSnapshot.findFirst({ orderBy: { takenAt: 'desc' } }),
  ]);
  const now = moscowMonth(new Date());
  const params = {
    mortgageRate: Number(settings?.mortgageRate ?? 0),
    taxRefunds: Number(settings?.taxRefunds ?? 0),
  };
  const portfolio = Number(latest?.portfolio ?? 0);
  const current = compare(portfolio, months, params, now);
  const rows = ledger(months, params.mortgageRate, now);
  const details = latest?.details as PortfolioDetails | null | undefined;

  const log = snapshots.map((s) => ({
    time: s.takenAt.getTime(),
    label: moscowTime(s.takenAt),
    month: moscowMonth(s.takenAt),
    portfolio: Number(s.portfolio),
    surplus: Number(s.surplus),
  }));
  const paidBy = new Map(rows.map((r) => [r.month, r.paid]));
  const times = log.map((s) => s.time);
  const labels = log.map((s) => s.label);

  // last snapshot of each month; change against the previous month that has one
  const monthEnd = new Map(log.map((s) => [s.month, s]));
  let prev: number | null = null;
  const table = rows
    .map((r) => {
      const end = monthEnd.get(r.month);
      const change = end && prev != null ? end.surplus - prev : null;
      if (end) prev = end.surplus;
      return { ...r, end, change };
    })
    .reverse();

  return (
    <>
      <PageHeader
        title="Investments"
        description={
          latest
            ? `ИИС vs prepaying the mortgage · updated ${moscowTime(latest.takenAt)} (Moscow)`
            : 'ИИС vs prepaying the mortgage · no data yet'
        }
        actions={settings && months.length > 0 && <UpdateNow />}
      />
      <div className="grid gap-4">
        {settings?.lastError ? (
          <div
            role="alert"
            className="flex gap-2 rounded-lg border border-destructive/40 p-3 text-sm"
          >
            <AlertTriangle className="size-4 shrink-0 translate-y-0.5 text-destructive" />
            <div>
              <div className="font-medium">
                The last update failed
                {settings.lastAttemptAt &&
                  ` (${moscowTime(settings.lastAttemptAt)})`}
              </div>
              <div className="text-muted-foreground">{settings.lastError}</div>
            </div>
          </div>
        ) : (
          !tinvestConfigured() && (
            <p className="rounded-lg border p-3 text-sm text-muted-foreground">
              Automatic updates are off: the T-Invest token is not set up on the
              server.
            </p>
          )
        )}

        {latest && settings && (
          <Card>
            <CardContent className="grid gap-4 text-sm">
              <div>
                <div className="text-muted-foreground">
                  {current.surplus >= 0
                    ? 'Investing is ahead by'
                    : 'Prepaying would have been better by'}
                </div>
                <div
                  className={cn(
                    'text-3xl font-semibold tabular-nums',
                    tone(current.surplus),
                  )}
                >
                  {signed(current.surplus)}
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3 md:grid-cols-5">
                <Stat label="Portfolio" value={rub(portfolio)} />
                <Stat label="Paid in" value={rub(current.paid)} />
                <Stat label="Tax refunds" value={rub(params.taxRefunds)} />
                <Stat
                  label={`Interest saved (${params.mortgageRate}%)`}
                  value={rub(current.interest)}
                />
                <Stat label="Dividends" value={rub(current.dividends)} />
              </div>
              <p className="text-xs text-muted-foreground">
                Surplus = portfolio − paid in + tax refunds − interest saved +
                dividends. Interest saved is what prepaying the mortgage with
                the same money would have saved.
              </p>
            </CardContent>
          </Card>
        )}

        {log.length > 1 && (
          <div className="grid gap-4 lg:grid-cols-2">
            <Card className="min-w-0">
              <CardHeader>
                <CardTitle>Portfolio</CardTitle>
              </CardHeader>
              <CardContent>
                <PortfolioChart
                  times={times}
                  labels={labels}
                  portfolio={log.map((s) => s.portfolio)}
                  paid={log.map((s) => paidBy.get(s.month) ?? 0)}
                />
              </CardContent>
            </Card>
            <Card className="min-w-0">
              <CardHeader>
                <CardTitle>Surplus vs prepaying</CardTitle>
              </CardHeader>
              <CardContent>
                <SurplusChart
                  times={times}
                  labels={labels}
                  surplus={log.map((s) => s.surplus)}
                />
              </CardContent>
            </Card>
          </div>
        )}

        <div className="grid items-start gap-4 md:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle>Add money or dividends</CardTitle>
            </CardHeader>
            <CardContent>
              <AddForm month={now} />
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle>Mortgage and taxes</CardTitle>
            </CardHeader>
            <CardContent>
              <SettingsForm
                mortgageRate={settings ? String(params.mortgageRate) : ''}
                taxRefunds={settings ? String(params.taxRefunds) : ''}
              />
            </CardContent>
          </Card>
        </div>

        {details && (
          <Card>
            <CardHeader>
              <CardTitle>Positions</CardTitle>
              <CardDescription>
                {details.totals
                  .map((t) => `${t.type} ${rub(t.value)}`)
                  .join(' · ')}
              </CardDescription>
            </CardHeader>
            <CardContent className="p-0">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="pl-4">Position</TableHead>
                    <TableHead className="hidden text-right md:table-cell">
                      Quantity
                    </TableHead>
                    <TableHead className="text-right">Value</TableHead>
                    <TableHead className="pr-4 text-right">Yield</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {details.positions.map((p, i) => (
                    <TableRow key={i}>
                      <TableCell className="pl-4">
                        <div className="font-medium">{p.name}</div>
                        <div className="text-xs text-muted-foreground">
                          {p.type}
                          <span className="md:hidden">
                            {' '}
                            · {p.quantity.toLocaleString('en-US')}
                          </span>
                        </div>
                      </TableCell>
                      <TableCell className="hidden text-right tabular-nums md:table-cell">
                        {p.quantity.toLocaleString('en-US')}
                      </TableCell>
                      <TableCell className="text-right tabular-nums">
                        {money(p.value, p.currency)}
                      </TableCell>
                      <TableCell
                        className={cn(
                          'pr-4 text-right tabular-nums',
                          p.yield !== 0 && tone(p.yield),
                        )}
                      >
                        {p.yield > 0 ? '+' : p.yield < 0 ? '−' : ''}
                        {money(Math.abs(p.yield), p.currency)}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        )}

        {table.length > 0 && (
          <Card>
            <CardHeader>
              <CardTitle>By month</CardTitle>
              <CardDescription>
                Portfolio and surplus are from the last update of the month.
              </CardDescription>
            </CardHeader>
            <CardContent className="p-0">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="pl-4">Month</TableHead>
                    <TableHead className="hidden text-right md:table-cell">
                      Paid in
                    </TableHead>
                    <TableHead className="hidden text-right md:table-cell">
                      Dividends
                    </TableHead>
                    <TableHead className="hidden text-right md:table-cell">
                      Interest
                    </TableHead>
                    <TableHead className="text-right">Portfolio</TableHead>
                    <TableHead className="pr-4 text-right">Surplus</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {table.map((r) => (
                    <TableRow key={r.month}>
                      <TableCell className="pl-4 align-top whitespace-normal">
                        <div className="font-medium">
                          {monthLabel(r.month)}
                          {r.month === now && (
                            <span className="font-normal text-muted-foreground">
                              {' '}
                              so far
                            </span>
                          )}
                        </div>
                        <div className="text-xs text-muted-foreground md:hidden">
                          {r.input !== 0 && <div>paid in {rub(r.input)}</div>}
                          {r.dividends !== 0 && (
                            <div>dividends {rub(r.dividends)}</div>
                          )}
                          <div>interest {rub(r.interestMonth)}</div>
                        </div>
                        {r.note && (
                          <div className="text-xs break-words text-muted-foreground">
                            {r.note}
                          </div>
                        )}
                      </TableCell>
                      <TableCell className="hidden text-right align-top tabular-nums md:table-cell">
                        {r.input ? rub(r.input) : '—'}
                      </TableCell>
                      <TableCell className="hidden text-right align-top tabular-nums md:table-cell">
                        {r.dividends ? rub(r.dividends) : '—'}
                      </TableCell>
                      <TableCell className="hidden text-right align-top tabular-nums md:table-cell">
                        {rub(r.interestMonth)}
                      </TableCell>
                      <TableCell className="text-right align-top tabular-nums">
                        {r.end ? rub(r.end.portfolio) : '—'}
                      </TableCell>
                      <TableCell className="pr-4 text-right align-top tabular-nums">
                        {r.end ? (
                          <>
                            <div className={tone(r.end.surplus)}>
                              {signed(r.end.surplus)}
                            </div>
                            {r.change != null && (
                              <div className="text-xs text-muted-foreground">
                                {signed(r.change)} in month
                              </div>
                            )}
                          </>
                        ) : (
                          '—'
                        )}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        )}
      </div>
    </>
  );
}
