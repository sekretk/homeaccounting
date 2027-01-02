'use client';

import { TimeChart } from '@/components/charts/time-chart';
import { rub } from '@/lib/format';

type Props = { times: number[]; labels: string[] };

export function PortfolioChart({
  portfolio,
  paid,
  ...x
}: Props & { portfolio: number[]; paid: number[] }) {
  return (
    <TimeChart
      {...x}
      format={rub}
      series={[
        { name: 'Portfolio', color: 'var(--series-1)', values: portfolio },
        {
          name: 'Paid in',
          color: 'var(--series-other)',
          values: paid,
          step: true,
        },
      ]}
    />
  );
}

export function SurplusChart({ surplus, ...x }: Props & { surplus: number[] }) {
  return (
    <TimeChart
      {...x}
      zero
      format={rub}
      series={[{ name: 'Surplus', color: 'var(--series-2)', values: surplus }]}
    />
  );
}
