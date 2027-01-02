import { ApiError, apiRoute } from '@/lib/api/route';
import { updateInvestments } from '@/lib/investments/store';

/** POST without a body: fetch the portfolio from T-Invest and record a snapshot, like "Update now". */
export const POST = apiRoute(
  'add',
  async () => {
    const { error } = await updateInvestments();
    if (error) throw new ApiError(502, error);
    return { ok: true };
  },
  201,
);
