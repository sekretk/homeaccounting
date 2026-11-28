import { notFound } from 'next/navigation';
import { Plus } from 'lucide-react';
import { SubmitButton } from '@/components/submit-button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { NativeSelect } from '@/components/ui/native-select';
import { addDictItem } from '../actions';
import { DICTS, isDict, listDict } from '../dict';
import { DictRow } from '../dict-row';

export const dynamic = 'force-dynamic';

export default async function DictPage({
  params,
}: {
  params: Promise<{ dict: string }>;
}) {
  const { dict } = await params;
  if (!isDict(dict)) notFound();
  const cfg = DICTS[dict];
  const items = await listDict(dict);
  const active = items.filter((i) => !i.archived).length;

  return (
    <div className="grid gap-6">
      <Card>
        <CardHeader>
          <CardTitle>{cfg.title}</CardTitle>
          <CardDescription>
            {active} active · {items.length - active} archived · used by{' '}
            {cfg.usedBy}. Archived entries are kept on existing records but
            can’t be picked for new ones.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form
            action={addDictItem}
            className="flex flex-col gap-2 sm:flex-row"
          >
            <input type="hidden" name="dict" value={dict} />
            <Input
              name="name"
              placeholder="New name"
              required
              className="flex-1"
            />
            {dict === 'vehicles' && (
              <NativeSelect name="extra" aria-label="Type" className="sm:w-40">
                <option value="car">Car</option>
                <option value="moto">Motorcycle</option>
              </NativeSelect>
            )}
            <SubmitButton>
              <Plus /> Add
            </SubmitButton>
          </form>
        </CardContent>
      </Card>
      <Card className="gap-0 py-0">
        <div className="divide-y">
          {items.map((i) => (
            <DictRow
              key={i.id}
              dict={dict}
              item={i}
              withColor={cfg.color}
              href={dict === 'vehicles' ? `/garage/${i.id}` : undefined}
            />
          ))}
        </div>
        {!items.length && (
          <p className="p-6 text-sm text-muted-foreground">Nothing here yet.</p>
        )}
      </Card>
    </div>
  );
}
