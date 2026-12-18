import type { CapacitorConfig } from '@capacitor/cli';

// The phone app is a native shell around the live website. Logins, the admin
// screens and Logicware all run on the server, so the app opens
// fromstore2door.com rather than bundling a copy of the site.
// capacitor-web/ only holds a fallback page shown if the site can't load.
const config: CapacitorConfig = {
  appId: 'com.fromstore2door.app',
  appName: 'FromStore2Door',
  webDir: 'capacitor-web',
  server: {
    url: 'https://fromstore2door.com/account',
    errorPath: 'index.html',
    androidScheme: 'https',
  },
  android: {
    allowMixedContent: false,
  },
};

export default config;
