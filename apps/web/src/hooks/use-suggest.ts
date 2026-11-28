'use client';

import { useEffect, useState } from 'react';
import type { SuggestResponse } from '@/app/api/suggest/route';

export type SuggestKind =
  'category' | 'counterparty' | 'bank' | 'project' | 'source';

// One request per kind per page load; shared by the add form and every inline editor.
const cache = new Map<SuggestKind, Promise<SuggestResponse>>();

export function useSuggest(kind: SuggestKind): SuggestResponse | null {
  const [data, setData] = useState<SuggestResponse | null>(null);
  useEffect(() => {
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
