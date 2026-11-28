'use client';

import { useState } from 'react';
import { Loader2, Pencil, Upload } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { SubmitButton } from '@/components/submit-button';
import { updateRow } from './actions';

export { SubmitButton };

export function UploadForm() {
  const [busy, setBusy] = useState(false);
  const [name, setName] = useState('');
  return (
    <form
      action="/api/import"
      method="post"
      encType="multipart/form-data"
      onSubmit={() => setBusy(true)}
      className="flex flex-wrap items-center gap-3"
    >
      <Input
        type="file"
        name="file"
        accept=".json,application/json"
        required
        className="max-w-xs"
        onChange={(e) => setName(e.target.files?.[0]?.name ?? '')}
      />
      <Button type="submit" disabled={busy || !name}>
        {busy ? <Loader2 className="animate-spin" /> : <Upload />}
        {busy ? 'Importing…' : 'Upload & import'}
      </Button>
    </form>
  );
}

export type EditableRow = {
  id: number;
  kind: 'expense' | 'income';
  sheet: string;
  rowNumber: number;
  date: string | null;
  description: string | null;
  amount: string | null;
  coefficient: string | null;
  category: string | null;
  counterparty: string | null;
  bank: string | null;
  project: string | null;
  tags: string | null;
  source: string | null;
  raw: Record<string, string | null>;
  issues: string[];
};

const EXPENSE_FIELDS = [
  ['date', 'Date (YYYY-MM-DD or DD.MM.YYYY)', undefined],
  ['description', 'Description', undefined],
  ['amount', 'Amount', undefined],
  ['coefficient', 'Coefficient (0–1, empty = 1)', undefined],
  ['category', 'Category', 'dl-category'],
  ['project', 'Project', 'dl-project'],
  ['counterparty', 'Counterparty', 'dl-counterparty'],
  ['bank', 'Bank', 'dl-bank'],
  ['tags', 'Tags (comma-separated)', undefined],
] as const;

const INCOME_FIELDS = [
  ['date', 'Date (YYYY-MM-DD or DD.MM.YYYY)', undefined],
  ['description', 'Description', undefined],
  ['amount', 'Amount, ₽', undefined],
  ['source', 'Source', 'dl-source'],
] as const;

export function RowEditor({
  row,
  issues,
}: {
  row: EditableRow;
  issues: string[];
}) {
  const [open, setOpen] = useState(false);
  const fields = row.kind === 'expense' ? EXPENSE_FIELDS : INCOME_FIELDS;
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="ghost" size="icon" aria-label="Edit row">
          <Pencil />
        </Button>
      </DialogTrigger>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>
            {row.sheet} · row {row.rowNumber}
          </DialogTitle>
          <DialogDescription>{issues.join(' · ')}</DialogDescription>
        </DialogHeader>
        <div className="rounded-md bg-muted p-3 font-mono text-xs">
          {Object.entries(row.raw).map(([k, v]) => (
            <div key={k}>
              <span className="text-muted-foreground">{k}:</span> {v}
            </div>
          ))}
        </div>
        <form
          action={async (fd) => {
            await updateRow(fd);
            setOpen(false);
          }}
          className="grid gap-3"
        >
          <input type="hidden" name="id" value={row.id} />
          {fields.map(([name, label, list]) => (
            <div key={name} className="grid gap-1.5">
              <Label htmlFor={`f-${row.id}-${name}`}>{label}</Label>
              <Input
                id={`f-${row.id}-${name}`}
                name={name}
                list={list}
                defaultValue={(row[name] as string | null) ?? ''}
                autoComplete="off"
              />
            </div>
          ))}
          <DialogFooter>
            <SubmitButton>Save & retry import</SubmitButton>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
