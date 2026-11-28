import { widgetRoute } from '@/lib/widgets/route';
import { loadAvgIncome } from '@/widgets/avg-income/data';

export const GET = widgetRoute(loadAvgIncome);
