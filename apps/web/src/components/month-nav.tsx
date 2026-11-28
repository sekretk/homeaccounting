import Link from 'next/link';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Button } from '@/components/ui/button';

/** ‹ November 2026 › — keeps other query params of the page path. */
export function MonthNav({
  path,
  label,
  prev,
  next,
}: {
  path: string;
  label: string;
  prev: string;
  next: string;
}) {
  return (
    <div className="flex items-center gap-1">
      <Button asChild variant="outline" size="icon" aria-label="Previous month">
        <Link href={`${path}?month=${prev}`}>
          <ChevronLeft />
        </Link>
      </Button>
      <span className="min-w-36 text-center text-sm font-medium">{label}</span>
      <Button asChild variant="outline" size="icon" aria-label="Next month">
        <Link href={`${path}?month=${next}`}>
          <ChevronRight />
        </Link>
      </Button>
    </div>
  );
}
