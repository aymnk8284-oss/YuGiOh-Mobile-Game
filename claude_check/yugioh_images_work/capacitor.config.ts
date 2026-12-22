import type { CapacitorConfig } from '@capacitor/cli';

/**
 * Capacitor configuration for the offline Android build.
 *
 * The app is deliberately granted NO internet permission by the AndroidManifest
 * merge below (appendUserAgent is unused; keep webDir pointed at the static
 * build). Rebuild `capacitor-www` with `npm run build:apk` BEFORE `npx cap sync`.
 */
const config: CapacitorConfig = {
  appId: 'com.yugioh.duelmaster.offline',
  appName: 'يوغي يو — مبارزة الأساطير',
  webDir: 'capacitor-www',
  bundledWebRuntime: false,
  server: {
    // Android 5+ WebView cannot load module scripts over file:// reliably,
    // so Capacitor serves the bundle from its local scheme. This is a local
    // WebView asset server, not a network request — the app still needs no
    // INTERNET permission.
    androidScheme: 'https',
  },
  android: {
    allowMixedContent: false,
    captureInput: true,
    backgroundColor: '#050310',
  },
};

export default config;
