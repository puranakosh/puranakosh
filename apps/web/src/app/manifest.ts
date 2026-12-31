import type { MetadataRoute } from 'next';

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'Puranakosh — Indian Heritage & Epigraphy Encyclopedia',
    short_name: 'Puranakosh',
    description:
      'Open 3-layer Indian heritage encyclopedia separating ASI archaeology & epigraphy from Sthala Puranas and scholarly correlations.',
    start_url: '/',
    display: 'standalone',
    background_color: '#070b1a',
    theme_color: '#070b1a',
    orientation: 'portrait-primary',
    icons: [
      { src: '/icon-192.png', sizes: '192x192', type: 'image/png' },
      { src: '/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
  };
}
