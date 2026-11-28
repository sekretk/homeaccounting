'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { cn } from '@/lib/utils';

const TABS = [
  { href: '/reports/expenses', label: 'Expenses' },
  { href: '/reports/projects', label: 'Projects' },
];

export function ReportTabs() {
  const path = usePathname();
  return (
    <nav
      className="mb-6 inline-flex rounded-lg bg-muted p-1"
      aria-label="Reports"
    >
      {TABS.map((t) => (
        <Link
          key={t.href}
          href={t.href}
          className={cn(
            'rounded-md px-3 py-1.5 text-sm font-medium transition-colors',
            path.startsWith(t.href)
              ? 'bg-background shadow-sm'
              : 'text-muted-foreground hover:text-foreground',
          )}
        >
          {t.label}
        </Link>
      ))}
    </nav>
  );
}
