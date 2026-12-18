import type { CapacitorConfig } from '@capacitor/cli';

// The phone app is a native shell around the live website. Logins, the admin
// screens and Logicware all run on the server, so the app opens
// fromstore2door.com rather than bundling a copy of the site.
// capacitor-web/ only holds a fallback page shown if the site can't load.
//
// Set APP_URL to the address where this Next.js app is deployed, then run
// `npx cap sync android` before building, e.g.
//   APP_URL=https://your-backend.hosted.app npx cap sync android
const APP_URL = process.env.APP_URL || 'https://fromstore2door.com';

const config: CapacitorConfig = {
  appId: 'com.fromstore2door.app',
  appName: 'FromStore2Door',
  webDir: 'capacitor-web',
  server: {
    url: `${APP_URL.replace(/\/$/, '')}/account`,
    errorPath: 'index.html',
    androidScheme: 'https',
  },
  android: {
    allowMixedContent: false,
  },
};

export default config;
