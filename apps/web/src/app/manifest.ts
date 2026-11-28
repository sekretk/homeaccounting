import type { MetadataRoute } from 'next';

// Makes the app installable ("Add to Home screen" / "Install app" in Chrome on Android).
export default function manifest(): MetadataRoute.Manifest {
  return {
    id: '/',
    name: 'Home Accounting',
    short_name: 'Accounting',
    description: 'Household expenses, incomes and projects',
    lang: 'en',
    start_url: '/expenses',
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
      { name: 'Add expense', url: '/expenses' },
      { name: 'Reports', url: '/reports/expenses' },
    ],
  };
}
