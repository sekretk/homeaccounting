'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { cn } from '@/lib/utils';

export const ADMIN_TABS = [
  { href: '/admin/categories', label: 'Categories', group: 'Expenses' },
  { href: '/admin/projects', label: 'Projects', group: 'Expenses' },
  { href: '/admin/banks', label: 'Banks', group: 'Expenses' },
  {
    href: '/admin/counterparties',
    label: 'Counterparties',
    group: 'Expenses & garage',
  },
  { href: '/admin/sources', label: 'Income sources', group: 'Incomes' },
  { href: '/admin/vehicles', label: 'Vehicles', group: 'Garage' },
];

export function AdminTabs() {
  const path = usePathname();
  return (
    <nav
      className="-mx-4 mb-6 overflow-x-auto px-4 md:mx-0 md:px-0"
      aria-label="Dictionaries"
    >
      <div className="inline-flex min-w-max rounded-lg bg-muted p-1">
        {ADMIN_TABS.map((t) => (
          <Link
            key={t.href}
            href={t.href}
            title={t.group}
            className={cn(
              'rounded-md px-3 py-1.5 text-sm font-medium whitespace-nowrap transition-colors',
              path.startsWith(t.href)
                ? 'bg-background shadow-sm'
                : 'text-muted-foreground hover:text-foreground',
            )}
          >
            {t.label}
          </Link>
        ))}
      </div>
    </nav>
  );
}
