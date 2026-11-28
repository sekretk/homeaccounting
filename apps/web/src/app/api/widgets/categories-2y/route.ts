import { widgetRoute } from '@/lib/widgets/route';
import { loadCategories2y } from '@/widgets/categories-2y/data';

export const GET = widgetRoute(loadCategories2y);
