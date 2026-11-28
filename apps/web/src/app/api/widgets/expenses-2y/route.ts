import { widgetRoute } from '@/lib/widgets/route';
import { loadExpenses2y } from '@/widgets/expenses-2y/data';

export const GET = widgetRoute(loadExpenses2y);
