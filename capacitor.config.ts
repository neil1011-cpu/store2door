import type { CapacitorConfig } from '@capacitor/cli';

// The phone app is a native shell around the live website. Logins, the admin
// screens and Logicware all run on the server, so the app opens
// the live site rather than bundling a copy of it.
// capacitor-web/ only holds a fallback page shown if the site can't load.
//
// Set APP_URL to the address where this Next.js app is deployed, then run
// `npx cap sync android` before building, e.g.
//   APP_URL=https://your-backend.hosted.app npx cap sync android
const APP_URL = process.env.APP_URL || 'https://studio--swiftroute-3230b.us-central1.hosted.app';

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
