'use server';

import { revalidatePath } from 'next/cache';
import { requireUser } from '@/auth';
import { monthEntry, settingsData } from '@/lib/investments/input';
import {
  addMonthEntry,
  saveInvestmentSettings,
  updateInvestments,
} from '@/lib/investments/store';

export type FormState = {
  error?: string;
  ok?: string;
  /** what was typed, returned with an error: the browser form is reset after every submit */
  values?: Record<string, string>;
};

const refuse = (error: string, form: FormData): FormState => ({
  error,
  values: Object.fromEntries(
    [...form].flatMap(([k, v]) =>
      typeof v === 'string' && !k.startsWith('$') ? [[k, v]] : [],
    ),
  ),
});

const text = (form: FormData, key: string) => String(form.get(key) ?? '');

/** Adds the amounts to the month (a minus corrects a mistake); the note is appended. */
export async function addToMonth(
  _prev: FormState,
  form: FormData,
): Promise<FormState> {
  await requireUser();
  const r = monthEntry({
    month: text(form, 'month'),
    input: text(form, 'input'),
    dividends: text(form, 'dividends'),
    note: text(form, 'note'),
  });
  if ('error' in r) return refuse(r.error, form);
  await addMonthEntry(r.data);
  revalidatePath('/investments');
  return { ok: `Added to ${r.data.month}` };
}

export async function saveSettings(
  _prev: FormState,
  form: FormData,
): Promise<FormState> {
  await requireUser();
  const r = settingsData({
    mortgageRate: text(form, 'mortgageRate'),
    taxRefunds: text(form, 'taxRefunds'),
  });
  if ('error' in r) return refuse(r.error, form);
  await saveInvestmentSettings(r.data);
  revalidatePath('/investments');
  return { ok: 'Saved' };
}

export async function updateNow(): Promise<FormState> {
  await requireUser();
  const { error } = await updateInvestments();
  revalidatePath('/investments');
  return error ? { error } : { ok: 'Updated' };
}
