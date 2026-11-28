import { widgetRoute } from '@/lib/widgets/route';
import { loadActiveProjects } from '@/widgets/active-projects/data';

export const GET = widgetRoute(loadActiveProjects);
