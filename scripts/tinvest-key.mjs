#!/usr/bin/env node
/**
 * Set or replace the T-Invest token of the Investments page (decision 0009).
 *
 *   node scripts/tinvest-key.mjs
 *
 * Run it in your own terminal. It asks for a READ-ONLY token without showing it, checks it with
 * T-Invest, lets you choose the account, and stores both in the cluster Secret homeaccounting-tinvest.
 * Nothing is written to disk or printed, and nothing reaches git or GitHub.
 */
import { execFileSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { createInterface } from 'node:readline/promises';

const RUSSIAN_ROOT_CA = readFileSync(
  new URL(
    '../apps/web/src/lib/investments/russian-root-ca.ts',
    import.meta.url,
  ),
  'utf8',
).match(/-----BEGIN CERTIFICATE-----[^-]+-----END CERTIFICATE-----/)[0];
const NS = 'homeaccounting';
const SECRET = 'homeaccounting-tinvest';
process.env.KUBECONFIG ||= `${homedir()}/.kube/vds-homeaccounting-deployer.yaml`;

const fail = (msg) => {
  console.error(msg);
  process.exit(1);
};
const kubectl = (args, input) => {
  try {
    return execFileSync('kubectl', ['-n', NS, ...args], {
      input,
      encoding: 'utf8',
      stdio: ['pipe', 'pipe', 'pipe'],
    });
  } catch (e) {
    fail(`kubectl ${args[0]} failed: ${String(e.stderr || e.message).trim()}`);
  }
};

function askHidden(question) {
  return new Promise((resolve) => {
    const { stdin, stdout } = process;
    stdout.write(question);
    stdin.setRawMode(true);
    stdin.setEncoding('utf8');
    stdin.resume();
    let value = '';
    const onData = (chunk) => {
      for (const c of chunk) {
        if (c === '\u0003') {
          stdin.setRawMode(false);
          stdout.write('\n');
          process.exit(130);
        }
        if (c === '\r' || c === '\n') {
          stdin.off('data', onData);
          stdin.setRawMode(false);
          stdin.pause();
          stdout.write('\n');
          return resolve(value.trim());
        }
        if (c === '\u007f') value = value.slice(0, -1);
        else value += c;
      }
    };
    stdin.on('data', onData);
  });
}

/**
 * Runs inside the app pod: that is where the token will be used, and T-Invest may be unreachable from
 * a laptop (VPN). Token and certificate go through stdin, so they never appear in a process list.
 */
const IN_POD = `
const { request } = require('node:https');
const { rootCertificates } = require('node:tls');
let input = '';
process.stdin.on('data', (d) => (input += d)).on('end', () => {
  const { token, ca } = JSON.parse(input);
  const done = (r) => console.log(JSON.stringify(r));
  const req = request({
    host: 'invest-public-api.tbank.ru',
    path: '/rest/tinkoff.public.invest.api.contract.v1.UsersService/GetAccounts',
    method: 'POST',
    ca: [...rootCertificates, ca],
    headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
    signal: AbortSignal.timeout(20000),
  }, (res) => {
    let text = '';
    res.setEncoding('utf8');
    res.on('data', (c) => (text += c));
    res.on('end', () => done({ status: res.statusCode, text }));
  });
  req.on('error', (e) => done({ error: e.code || e.name }));
  req.end('{}');
});`;

if (!process.stdin.isTTY) fail('Run this in your own terminal.');
kubectl(['get', 'deploy', 'homeaccounting', '-o', 'name']); // fail early without cluster access

// a token is printable ASCII; this also drops the escape codes terminals add around a paste
const token = (await askHidden('T-Invest read-only token (hidden): ')).replace(
  /\u001b\[20[01]~/g,
  '',
);
if (!/^[\x21-\x7e]{20,}$/.test(token))
  fail('That does not look like a token. Nothing was changed.');

console.log('Checking it with T-Invest from the server…');
const { status, text, error } = JSON.parse(
  kubectl(
    ['exec', '-i', 'deploy/homeaccounting', '--', 'node', '-e', IN_POD],
    JSON.stringify({ token, ca: RUSSIAN_ROOT_CA }),
  ),
);
if (error)
  fail(`The server could not reach T-Invest (${error}). Nothing was changed.`);
if (status === 401 || status === 403)
  fail('T-Invest refused the token: wrong or expired. Nothing was changed.');
if (status !== 200)
  fail(`T-Invest answered HTTP ${status}. Nothing was changed.`);
const all = JSON.parse(text).accounts ?? [];
if (all.some((a) => a.accessLevel === 'ACCOUNT_ACCESS_LEVEL_FULL_ACCESS'))
  fail(
    'This token can trade. Issue a read-only one in T-Bank and run the script again. Nothing was changed.',
  );
const accounts = all.filter(
  (a) =>
    a.status === 'ACCOUNT_STATUS_OPEN' &&
    a.accessLevel !== 'ACCOUNT_ACCESS_LEVEL_NO_ACCESS',
);
if (!accounts.length)
  fail('The token sees no open accounts. Nothing was changed.');

const TYPES = {
  ACCOUNT_TYPE_TINKOFF: 'brokerage',
  ACCOUNT_TYPE_TINKOFF_IIS: 'ИИС',
};
console.log('\nAccounts:');
accounts.forEach((a, i) =>
  console.log(
    `  ${i + 1}. ${a.name || 'no name'} (${TYPES[a.type] ?? a.type ?? 'other'})`,
  ),
);
const rl = createInterface({ input: process.stdin, output: process.stdout });
const choice = (
  await rl.question('ИИС account: its number in the list, or the account ID: ')
).trim();
rl.close();
const account =
  accounts.find((a) => String(a.id) === choice) ??
  (/^\d{1,2}$/.test(choice) ? accounts[Number(choice) - 1] : undefined);
if (!account) fail('No such account. Nothing was changed.');

// server-side apply: no copy of the values in the last-applied annotation
kubectl(
  [
    'apply',
    '--server-side',
    '--force-conflicts',
    '--field-manager=tinvest-key',
    '-f',
    '-',
  ],
  JSON.stringify({
    apiVersion: 'v1',
    kind: 'Secret',
    metadata: { name: SECRET, namespace: NS },
    type: 'Opaque',
    stringData: {
      TINVEST_TOKEN: token,
      TINVEST_ACCOUNT_ID: String(account.id),
      INVESTMENTS_JOB_KEY: randomBytes(32).toString('hex'),
    },
  }),
);
console.log('Saved. Restarting the app…');
// env vars are read at start
kubectl(['rollout', 'restart', 'deploy/homeaccounting']);
kubectl(['rollout', 'status', 'deploy/homeaccounting', '--timeout=180s']);
console.log('Done. Open Investments and press "Update now".');
