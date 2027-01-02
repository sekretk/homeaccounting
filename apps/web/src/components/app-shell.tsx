'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useState, type ReactNode } from 'react';
import {
  BarChart3,
  LayoutDashboard,
  LogOut,
  Menu,
  Receipt,
  Settings,
  TrendingUp,
  Wallet,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Sheet,
  SheetContent,
  SheetTitle,
  SheetTrigger,
} from '@/components/ui/sheet';
import { cn } from '@/lib/utils';

/** `href` opens the section's first tab directly; `match` keeps the item active on every tab. */
const NAV = [
  { href: '/expenses', match: '/expenses', label: 'Expenses', icon: Receipt },
  { href: '/incomes', match: '/incomes', label: 'Incomes', icon: Wallet },
  {
    href: '/overview',
    match: '/overview',
    label: 'Overview',
    icon: LayoutDashboard,
  },
  {
    href: '/reports/expenses',
    match: '/reports',
    label: 'Reports',
    icon: BarChart3,
  },
  {
    href: '/investments',
    match: '/investments',
    label: 'Investments',
    icon: TrendingUp,
  },
  // Garage is reached from Admin → Vehicles (and the Overview garage widget)
  {
    href: '/admin/categories',
    match: '/admin',
    label: 'Admin',
    icon: Settings,
  },
];

function NavLinks({ onNavigate }: { onNavigate?: () => void }) {
  const path = usePathname();
  return (
    <nav className="flex flex-col gap-1">
      {NAV.map(({ href, match, label, icon: Icon }) => {
        const active =
          path.startsWith(match) ||
          (match === '/admin' && path.startsWith('/garage'));
        return (
          <Link
            key={href}
            href={href}
            onClick={onNavigate}
            className={cn(
              'flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium transition-colors',
              active
                ? 'bg-primary text-primary-foreground'
                : 'text-muted-foreground hover:bg-muted hover:text-foreground',
            )}
          >
            <Icon className="size-4" />
            {label}
          </Link>
        );
      })}
    </nav>
  );
}

function UserBlock({
  email,
  signOut,
}: {
  email: string;
  signOut: () => Promise<void>;
}) {
  return (
    <div className="flex flex-col gap-2 border-t pt-4">
      <Link
        href="/account"
        className="truncate text-sm text-muted-foreground hover:text-foreground"
      >
        {email}
      </Link>
      <form action={signOut}>
        <Button type="submit" variant="outline" size="sm" className="w-full">
          <LogOut /> Sign out
        </Button>
      </form>
    </div>
  );
}

export function AppShell({
  email,
  signOut,
  children,
}: {
  email: string;
  signOut: () => Promise<void>;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  return (
    <div className="min-h-dvh bg-muted/30 md:grid md:grid-cols-[15rem_1fr]">
      <aside className="sticky top-0 hidden h-dvh flex-col justify-between border-r bg-background p-4 md:flex">
        <div className="flex flex-col gap-6">
          <Link href="/expenses" className="px-3 text-lg font-semibold">
            ₽ Home Accounting
          </Link>
          <NavLinks />
        </div>
        <UserBlock email={email} signOut={signOut} />
      </aside>

      <header className="sticky top-0 z-30 flex h-12 items-center gap-2 border-b bg-background px-4 md:hidden">
        <Sheet open={open} onOpenChange={setOpen}>
          <SheetTrigger asChild>
            <Button variant="ghost" size="icon" aria-label="Open menu">
              <Menu />
            </Button>
          </SheetTrigger>
          <SheetContent
            side="left"
            className="flex w-72 flex-col justify-between p-4"
          >
            <div className="flex flex-col gap-6">
              <SheetTitle className="px-3">₽ Home Accounting</SheetTitle>
              <NavLinks onNavigate={() => setOpen(false)} />
            </div>
            <UserBlock email={email} signOut={signOut} />
          </SheetContent>
        </Sheet>
        <span className="font-semibold">Home Accounting</span>
      </header>

      <main className="mx-auto w-full max-w-6xl p-4 md:p-8">{children}</main>
    </div>
  );
}

export function PageHeader({
  title,
  description,
  actions,
}: {
  title: string;
  description?: ReactNode;
  actions?: ReactNode;
}) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
        {description && (
          <p className="mt-1 text-sm text-muted-foreground">{description}</p>
        )}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  );
}
