import { widgetRoute } from '@/lib/widgets/route';
import { loadSpending6m } from '@/widgets/spending-6m/data';

export const GET = widgetRoute(loadSpending6m);
