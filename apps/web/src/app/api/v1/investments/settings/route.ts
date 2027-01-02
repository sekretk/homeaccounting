import { ApiError, apiRoute, readBody, valid } from '@/lib/api/route';
import { settingsData } from '@/lib/investments/input';
import { loadSettings, saveInvestmentSettings } from '@/lib/investments/store';

/** PATCH { mortgageRate?, taxRefunds? }: only the given fields change. */
export const PATCH = apiRoute('write', async ({ req }) => {
  const b = await readBody(req, ['mortgageRate', 'taxRefunds']);
  if (!Object.keys(b).length) throw new ApiError(400, 'Nothing to change');
  const cur = await loadSettings();
  const s = await saveInvestmentSettings(
    valid(
      settingsData({
        mortgageRate: b.mortgageRate ?? String(cur?.mortgageRate ?? ''),
        taxRefunds: b.taxRefunds ?? String(cur?.taxRefunds ?? ''),
      }),
    ),
  );
  return {
    mortgageRate: Number(s.mortgageRate),
    taxRefunds: Number(s.taxRefunds),
  };
});
