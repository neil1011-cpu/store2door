import type { MetadataRoute } from 'next';

// Web app manifest: lets customers install FromStore2Door on their phone
// ("Add to Home screen") and open it full-screen like an app.
export default function manifest(): MetadataRoute.Manifest {
  return {
    id: '/',
    name: 'FromStore2Door',
    short_name: 'Store2Door',
    description: 'Shipping from Florida to Jamaica: track packages, send pre-alerts and see what you owe.',
    start_url: '/account',
    scope: '/',
    display: 'standalone',
    orientation: 'portrait',
    background_color: '#ffffff',
    theme_color: '#ffffff',
    icons: [
      { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
      { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
      { src: '/icons/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
  };
}
