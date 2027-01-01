'use client';

import { useEffect, useState } from 'react';
import type { SuggestResponse } from '@/app/api/suggest/route';

export type SuggestKind =
  'category' | 'counterparty' | 'bank' | 'project' | 'source' | 'record';

// One request per kind per page load; shared by the add form and every inline editor.
const cache = new Map<SuggestKind, Promise<SuggestResponse>>();
// Garage records are added and fixed right before linking a spend: reload them when a picker mounts.
const RECORD_MAX_AGE_MS = 5_000;
let recordsAt = 0;

export function useSuggest(kind: SuggestKind): SuggestResponse | null {
  const [data, setData] = useState<SuggestResponse | null>(null);
  useEffect(() => {
    if (kind === 'record' && Date.now() - recordsAt > RECORD_MAX_AGE_MS) {
      cache.delete(kind);
      recordsAt = Date.now();
    }
    if (!cache.has(kind))
      cache.set(
        kind,
        fetch(`/api/suggest?kind=${kind}`).then((r) =>
          r.ok ? r.json() : { options: [], top: [] },
        ),
      );
    let live = true;
    cache.get(kind)!.then((d) => live && setData(d));
    return () => {
      live = false;
    };
  }, [kind]);
  return data;
}

/** After creating an expense the usage order changes; drop cached suggestions. */
export const refreshSuggestions = () => cache.clear();
