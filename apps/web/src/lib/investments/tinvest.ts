import { request } from 'node:https';
import { rootCertificates } from 'node:tls';
import { RUSSIAN_ROOT_CA } from './russian-root-ca';

const HOST = 'invest-public-api.tbank.ru';
const PATH =
  '/rest/tinkoff.public.invest.api.contract.v1.OperationsService/GetPortfolio';
const TIMEOUT_MS = 30_000;

/** An error whose message is safe to store and show (never contains the token or account id). */
export class TInvestError extends Error {}

type Quotation = { units?: string | number; nano?: number; currency?: string };
type Raw = Record<string, unknown>;

export type Position = {
  name: string;
  type: string;
  quantity: number;
  /** quantity × price, incl. accrued bond interest */
  value: number;
  /** profit or loss on the position */
  yield: number;
  currency: string;
};
export type PortfolioDetails = {
  totals: { type: string; value: number }[];
  positions: Position[];
};

/** MoneyValue / Quotation → number. */
const amount = (v: unknown) => {
  const q = (v ?? {}) as Quotation;
  return Number(q.units ?? 0) + Number(q.nano ?? 0) / 1e9;
};

const TOTALS = {
  totalAmountShares: 'Shares',
  totalAmountBonds: 'Bonds',
  totalAmountEtf: 'Funds',
  totalAmountCurrencies: 'Cash',
  totalAmountFutures: 'Futures',
  totalAmountOptions: 'Options',
  totalAmountSp: 'Structured products',
};

export function parsePortfolio(body: unknown): {
  total: number;
  details: PortfolioDetails;
} {
  const b = (body ?? {}) as Raw;
  const t = b.totalAmountPortfolio as Quotation | undefined;
  const total = amount(t);
  // a missing total must not become a snapshot of zero
  if (!t || t.units == null || !Number.isFinite(total))
    throw new TInvestError('T-Invest sent an answer without a portfolio total');
  if (t.currency && t.currency.toLowerCase() !== 'rub')
    throw new TInvestError('T-Invest sent the total in another currency');
  const positions = Array.isArray(b.positions) ? (b.positions as Raw[]) : [];
  return {
    total,
    details: {
      totals: Object.entries(TOTALS)
        .map(([key, type]) => ({ type, value: amount(b[key]) }))
        .filter((x) => x.value !== 0),
      positions: positions
        .map((p) => {
          const quantity = amount(p.quantity);
          return {
            name: String(p.ticker || p.figi || '?'),
            type: String(p.instrumentType ?? ''),
            quantity,
            value: quantity * (amount(p.currentPrice) + amount(p.currentNkd)),
            yield: amount(p.expectedYield),
            currency: String(
              (p.currentPrice as Quotation | undefined)?.currency || 'rub',
            ).toLowerCase(),
          };
        })
        .sort((x, y) => y.value - x.value),
    },
  };
}

export const tinvestConfigured = () =>
  !!process.env.TINVEST_TOKEN && !!process.env.TINVEST_ACCOUNT_ID;

/** Live portfolio. The extra CA applies to this request only; verification stays on. */
export async function fetchPortfolio() {
  const token = process.env.TINVEST_TOKEN;
  const accountId = process.env.TINVEST_ACCOUNT_ID;
  if (!token || !accountId)
    throw new TInvestError('The T-Invest token is not set up on the server');
  const { status, text } = await new Promise<{ status: number; text: string }>(
    (resolve, reject) => {
      const req = request(
        {
          host: HOST,
          path: PATH,
          method: 'POST',
          ca: [...rootCertificates, RUSSIAN_ROOT_CA],
          headers: {
            Authorization: `Bearer ${token}`,
            'Content-Type': 'application/json',
          },
          signal: AbortSignal.timeout(TIMEOUT_MS),
        },
        (res) => {
          let text = '';
          res.setEncoding('utf8');
          res.on('data', (c) => (text += c));
          res.on('end', () => resolve({ status: res.statusCode ?? 0, text }));
          res.on('error', reject);
        },
      );
      req.on('error', reject);
      req.end(JSON.stringify({ accountId, currency: 'RUB' }));
    },
  ).catch((e: NodeJS.ErrnoException) => {
    throw new TInvestError(
      e.name === 'AbortError' || e.name === 'TimeoutError'
        ? 'T-Invest did not answer in time'
        : `Could not connect to T-Invest (${e.code ?? e.name})`,
    );
  });
  if (status === 401 || status === 403)
    throw new TInvestError(
      'T-Invest refused the token: it is wrong or expired. Issue a new read-only token.',
    );
  if (status !== 200)
    throw new TInvestError(`T-Invest answered HTTP ${status}`);
  let body: unknown;
  try {
    body = JSON.parse(text);
  } catch {
    throw new TInvestError('T-Invest sent an answer that is not JSON');
  }
  return parsePortfolio(body);
}
