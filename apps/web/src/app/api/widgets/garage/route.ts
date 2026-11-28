import { widgetRoute } from '@/lib/widgets/route';
import { loadGarage } from '@/widgets/garage/data';

export const GET = widgetRoute(loadGarage);
