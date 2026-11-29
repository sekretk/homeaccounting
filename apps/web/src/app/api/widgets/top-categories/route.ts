import { widgetRoute } from '@/lib/widgets/route';
import { loadTopCategories } from '@/widgets/top-categories/data';

export const GET = widgetRoute(loadTopCategories);
