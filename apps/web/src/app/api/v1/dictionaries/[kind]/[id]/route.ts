import { dictFields, dictKind, saveDict } from '@/lib/api/dictionaries';
import { apiRoute, intId, readBody } from '@/lib/api/route';

/** Rename, move or archive. There is no delete: archived entries stay on existing data. */
export const PATCH = apiRoute<{ kind: string; id: string }>(
  'write',
  async ({ req, params }) => {
    const kind = dictKind(params.kind);
    const id = intId(params.id);
    return saveDict(kind, id, await readBody(req, dictFields(kind, true)));
  },
);
