'use server';

import { revalidatePath } from 'next/cache';
import { prisma } from '@homeaccounting/db';
import { requireUser } from '@/auth';
import { moscowMonth } from '@/lib/investments/calc';
import { updateInvestments } from '@/lib/investments/store';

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

/** "12 500,50" → 12500.5; empty → 0; null if it is not an amount with up to two decimals. */
function amount(form: FormData, key: string) {
  const v = String(form.get(key) ?? '')
    .replace(/\s/g, '')
    .replace(',', '.')
    .replace('−', '-');
  if (!v) return 0;
  if (!/^-?\d{1,10}(\.\d{1,2})?$/.test(v)) return null;
  return Number(v);
}

/** Adds the amounts to the month (a minus corrects a mistake); the note is appended. */
export async function addToMonth(
  _prev: FormState,
  form: FormData,
): Promise<FormState> {
  await requireUser();
  const month = String(form.get('month') ?? '');
  const input = amount(form, 'input');
  const dividends = amount(form, 'dividends');
  const note = String(form.get('note') ?? '').trim() || null;
  if (!/^20\d{2}-(0[1-9]|1[0-2])$/.test(month) || month < '2015-01')
    return refuse('Choose a month', form);
  if (month > moscowMonth(new Date()))
    return refuse('The month is in the future', form);
  if (input == null || dividends == null)
    return refuse('Enter amounts like 12500 or 12500.50', form);
  if (!input && !dividends) return refuse('Enter an amount', form);
  if (note && note.length > 500) return refuse('The note is too long', form);
  // one statement, so two people adding at once don't lose an amount
  await prisma.$executeRaw`
    INSERT INTO investment_months AS m (month, input, dividends, note)
    VALUES (${month}, ${input}::numeric, ${dividends}::numeric, ${note}::text)
    ON CONFLICT (month) DO UPDATE SET
      input = m.input + excluded.input,
      dividends = m.dividends + excluded.dividends,
      note = NULLIF(concat_ws('; ', NULLIF(m.note, ''), excluded.note), '')`;
  revalidatePath('/investments');
  return { ok: `Added to ${month}` };
}

export async function saveSettings(
  _prev: FormState,
  form: FormData,
): Promise<FormState> {
  await requireUser();
  const rate = String(form.get('mortgageRate') ?? '')
    .trim()
    .replace(',', '.');
  const taxRefunds = amount(form, 'taxRefunds');
  if (!/^\d{1,2}(\.\d{1,3})?$/.test(rate))
    return refuse('Enter the rate in percent, like 7.5', form);
  if (taxRefunds == null || taxRefunds < 0)
    return refuse('Enter tax refunds like 52000', form);
  const data = { mortgageRate: rate, taxRefunds };
  await prisma.investmentSettings.upsert({
    where: { id: 1 },
    create: { id: 1, ...data },
    update: data,
  });
  revalidatePath('/investments');
  return { ok: 'Saved' };
}

export async function updateNow(): Promise<FormState> {
  await requireUser();
  const { error } = await updateInvestments();
  revalidatePath('/investments');
  return error ? { error } : { ok: 'Updated' };
}
