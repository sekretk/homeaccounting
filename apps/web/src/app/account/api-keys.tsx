'use client';

import { useActionState, useState, useTransition } from 'react';
import { Check, Copy, KeyRound, Loader2, Trash2 } from 'lucide-react';
import { SubmitButton } from '@/components/submit-button';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { NativeSelect } from '@/components/ui/native-select';
import { isScope, SCOPE_LABEL } from '@/lib/api/scopes';
import {
  createApiKey,
  revokeApiKey,
  type CreateKeyState,
} from './api-key-actions';

export type ApiKeyRow = {
  id: number;
  name: string;
  prefix: string;
  scope: string;
  expires: string | null;
  expired: boolean;
  lastUsed: string | null;
};

function NewKey({ value }: { value: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <div
      role="status"
      className="grid gap-2 rounded-lg border border-primary/40 bg-muted/50 p-3"
    >
      <p className="text-sm font-medium">
        Copy the key now. It won’t be shown again.
      </p>
      <code className="rounded bg-background p-2 text-xs break-all select-all">
        {value}
      </code>
      <Button
        type="button"
        variant="outline"
        className="h-10 md:h-8"
        onClick={async () => {
          await navigator.clipboard.writeText(value);
          setCopied(true);
        }}
      >
        {copied ? <Check /> : <Copy />} {copied ? 'Copied' : 'Copy key'}
      </Button>
    </div>
  );
}

function KeyRow({ row }: { row: ApiKeyRow }) {
  const [confirm, setConfirm] = useState(false);
  const [busy, start] = useTransition();
  return (
    <li className="flex items-center gap-3 py-2.5">
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
          <span className="truncate font-medium">{row.name}</span>
          <Badge variant={row.scope === 'write' ? 'default' : 'secondary'}>
            {isScope(row.scope) ? SCOPE_LABEL[row.scope] : row.scope}
          </Badge>
          {row.expired && <Badge variant="destructive">expired</Badge>}
        </div>
        <div className="text-xs text-muted-foreground">
          <code>{row.prefix}…</code> ·{' '}
          {row.lastUsed ? `last used ${row.lastUsed}` : 'never used'} ·{' '}
          {row.expires ? `expires ${row.expires}` : 'no expiry'}
        </div>
      </div>
      <Button
        type="button"
        variant={confirm ? 'destructive' : 'ghost'}
        className="h-10 min-w-10 md:h-8"
        aria-label={`${confirm ? 'Confirm revoke' : 'Revoke'} ${row.name}`}
        disabled={busy}
        onBlur={() => setConfirm(false)}
        onClick={() =>
          confirm ? start(() => revokeApiKey(row.id)) : setConfirm(true)
        }
      >
        {busy ? <Loader2 className="animate-spin" /> : <Trash2 />}
        {confirm && 'Revoke?'}
      </Button>
    </li>
  );
}

const ENDPOINTS = [
  ['GET, POST', '/expenses'],
  ['GET, PATCH, DELETE', '/expenses/:id'],
  ['GET, POST', '/incomes'],
  ['GET, PATCH, DELETE', '/incomes/:id'],
  ['GET', '/reports/expenses'],
  ['GET', '/reports/incomes'],
  ['GET', '/reports/balance'],
  ['GET', '/reports/vehicles'],
  ['GET', '/dictionaries'],
  ['POST', '/dictionaries/:kind'],
  ['PATCH', '/dictionaries/:kind/:id'],
  ['GET', '/vehicles'],
  ['GET, POST', '/vehicles/:id/records'],
  ['GET, PATCH, DELETE', '/records/:id'],
];

/** Personal API keys: list, create (shown once), revoke, and a short how-to. */
export function ApiKeys({
  keys,
  origin,
}: {
  keys: ApiKeyRow[];
  origin: string;
}) {
  const [state, action] = useActionState<CreateKeyState, FormData>(
    createApiKey,
    {},
  );
  const example = `curl ${origin}/api/v1/expenses \\
  -H "Authorization: Bearer $HA_KEY" \\
  -H "Content-Type: application/json" \\
  -d '{"description":"Coffee","amount":250,
       "category":"…","counterparty":"…"}'`;
  const mcp = `claude mcp add --scope user \\
  --transport http homeaccounting \\
  ${origin}/api/mcp \\
  --header "Authorization: Bearer $HA_KEY"`;
  return (
    <Card className="min-w-0 md:col-span-2">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <KeyRound className="size-4" /> API keys
        </CardTitle>
        <CardDescription>
          Let your scripts, phone shortcuts or assistants work with the app. Use
          one key per tool, so you can revoke it alone.
        </CardDescription>
      </CardHeader>
      <CardContent className="grid gap-5 md:grid-cols-2">
        <div className="grid min-w-0 content-start gap-4">
          {state.key && <NewKey key={state.key} value={state.key} />}
          {keys.length > 0 && (
            <ul className="divide-y">
              {keys.map((k) => (
                <KeyRow key={k.id} row={k} />
              ))}
            </ul>
          )}
          <form action={action} className="grid gap-3">
            <div className="grid gap-1.5">
              <Label htmlFor="key-name">New key for</Label>
              <Input
                id="key-name"
                name="name"
                maxLength={60}
                placeholder="Phone shortcut, bank SMS script…"
                className="h-10 md:h-8"
                required
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="grid gap-1.5">
                <Label htmlFor="key-scope">Access</Label>
                <NativeSelect
                  id="key-scope"
                  name="scope"
                  defaultValue="read"
                  className="[&>select]:h-10 md:[&>select]:h-8"
                >
                  <option value="read">Read only</option>
                  <option value="add">Read & add</option>
                  <option value="write">Full access</option>
                </NativeSelect>
              </div>
              <div className="grid gap-1.5">
                <Label htmlFor="key-expires">Expires</Label>
                <NativeSelect
                  id="key-expires"
                  name="expires"
                  defaultValue="90"
                  className="[&>select]:h-10 md:[&>select]:h-8"
                >
                  <option value="30">In 30 days</option>
                  <option value="90">In 90 days</option>
                  <option value="365">In a year</option>
                  <option value="never">Never</option>
                </NativeSelect>
              </div>
            </div>
            <p className="text-xs text-muted-foreground">
              “Read & add” creates entries but can’t change or delete anything.
            </p>
            {state.error && (
              <p className="text-sm text-destructive">{state.error}</p>
            )}
            <SubmitButton className="h-10 md:h-8">Create key</SubmitButton>
          </form>
        </div>
        <div className="grid min-w-0 content-start gap-3 text-sm">
          <p className="font-medium">How to use it</p>
          <pre className="overflow-x-auto rounded-lg bg-muted p-3 text-xs">
            {example}
          </pre>
          <ul className="grid gap-1 text-xs">
            {ENDPOINTS.map(([methods, path]) => (
              <li key={path} className="flex justify-between gap-3">
                <code>/api/v1{path}</code>
                <span className="text-right text-muted-foreground">
                  {methods}
                </span>
              </li>
            ))}
          </ul>
          <p className="text-xs text-muted-foreground">
            Categories, counterparties, banks and projects are given by name or
            id. Fields and filters are described in <code>docs/api.md</code> in
            the repository.
          </p>
          <p className="font-medium">AI apps (MCP)</p>
          <p className="text-xs text-muted-foreground">
            Apps that let you set a header can connect to{' '}
            <code className="break-all">{origin}/api/mcp</code> with the same
            key and see only what it allows. For Claude Code:
          </p>
          <pre className="overflow-x-auto rounded-lg bg-muted p-3 text-xs">
            {mcp}
          </pre>
        </div>
      </CardContent>
    </Card>
  );
}
