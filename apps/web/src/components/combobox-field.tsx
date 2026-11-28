'use client';

import { useState } from 'react';
import { Combobox } from '@/components/combobox';
import type { SuggestKind } from '@/hooks/use-suggest';

/** Combobox usable inside a plain <form> (server actions): submits its value as a hidden input. */
export function ComboboxField({
  name,
  kind,
  defaultValue = '',
  placeholder,
}: {
  name: string;
  kind: SuggestKind;
  defaultValue?: string;
  placeholder: string;
}) {
  const [value, setValue] = useState(defaultValue);
  return (
    <>
      <input type="hidden" name={name} value={value} />
      <Combobox
        kind={kind}
        value={value}
        onChange={setValue}
        placeholder={placeholder}
      />
    </>
  );
}
