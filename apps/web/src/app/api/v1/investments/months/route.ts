import { ApiError, apiRoute, readBody, valid } from '@/lib/api/route';
import { scopeAllows } from '@/lib/api/scopes';
import { moscowMonth } from '@/lib/investments/calc';
import { monthEntry } from '@/lib/investments/input';
import { addMonthEntry, loadMonths } from '@/lib/investments/store';

/** POST { month?, paidIn?, dividends?, note? }: adds to the month. Lowering a sum is a change, not an add. */
export const POST = apiRoute(
  'add',
  async ({ req, scope }) => {
    const b = await readBody(req, ['month', 'paidIn', 'dividends', 'note']);
    const entry = valid(
      monthEntry({
        month: b.month || moscowMonth(new Date()),
        input: b.paidIn ?? '',
        dividends: b.dividends ?? '',
        note: b.note ?? '',
      }),
    );
    if (
      (entry.input < 0 || entry.dividends < 0) &&
      !scopeAllows(scope, 'write')
    )
      throw new ApiError(403, 'A negative amount needs a full access API key');
    await addMonthEntry(entry);
    const m = (await loadMonths()).find((r) => r.month === entry.month)!;
    return {
      month: m.month,
      paidIn: m.input,
      dividends: m.dividends,
      note: m.note,
    };
  },
  201,
);
