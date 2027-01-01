import { dictFields, dictKind, saveDict } from '@/lib/api/dictionaries';
import { apiRoute, readBody } from '@/lib/api/route';

/** POST /api/v1/dictionaries/counterparties { "name": "…" }. Full access: new names are deliberate (ADR 0004). */
export const POST = apiRoute<{ kind: string }>(
  'write',
  async ({ req, params }) => {
    const kind = dictKind(params.kind);
    return saveDict(kind, null, await readBody(req, dictFields(kind, false)));
  },
  201,
);
