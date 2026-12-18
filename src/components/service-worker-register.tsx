'use client';

import { useEffect } from 'react';

// Registers /sw.js so the site can be installed as an app and shows an
// offline page instead of the browser's error when there's no connection.
export function ServiceWorkerRegister() {
  useEffect(() => {
    if (process.env.NODE_ENV !== 'production') return;
    if (!('serviceWorker' in navigator)) return;
    navigator.serviceWorker.register('/sw.js').catch((err) => {
      console.error('[SW_REGISTER_ERROR]', err);
    });
  }, []);
  return null;
}
