import {
  filteredSummary,
  filtersQuery,
  filtersWhere,
  readFilters,
} from '@/lib/expenses/filters';
import { expensePage } from '@/lib/expenses/query';
import { ExpenseReport } from './report-client';

export const dynamic = 'force-dynamic';

/** Expenses with AND-combined filters on every field, and the sum over ALL matching rows. */
export default async function ExpenseReportPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const filters = readFilters(await searchParams);
  const where = await filtersWhere(filters);
  const [initial, summary] = await Promise.all([
    expensePage(null, undefined, where),
    filteredSummary(where),
  ]);
  return (
    <ExpenseReport
      key={filtersQuery(filters)}
      filters={filters}
      initial={initial}
      summary={summary}
    />
  );
}
