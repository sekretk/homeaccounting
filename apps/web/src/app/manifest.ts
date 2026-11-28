import type { MetadataRoute } from 'next';

// Makes the app installable ("Add to Home screen" / "Install app" in Chrome on Android).
export default function manifest(): MetadataRoute.Manifest {
  return {
    id: '/',
    name: 'Домашняя бухгалтерия',
    short_name: 'Бухгалтерия',
    description: 'Траты, доходы и проекты семьи',
    lang: 'ru',
    start_url: '/',
    scope: '/',
    display: 'standalone',
    orientation: 'portrait',
    background_color: '#f7f7f5',
    theme_color: '#2f6f4f',
    icons: [
      {
        src: '/icons/192',
        sizes: '192x192',
        type: 'image/png',
        purpose: 'any',
      },
      {
        src: '/icons/512',
        sizes: '512x512',
        type: 'image/png',
        purpose: 'any',
      },
      {
        src: '/icons/512?maskable=1',
        sizes: '512x512',
        type: 'image/png',
        purpose: 'maskable',
      },
    ],
    shortcuts: [
      { name: 'Добавить трату', url: '/expenses' },
      { name: 'Отчёт по проектам', url: '/reports' },
    ],
  };
}
