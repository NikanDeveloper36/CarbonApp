import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'app.carbon.media',
  appName: 'کربن | Carbon',
  webDir: 'dist',
  backgroundColor: '#0a0a0b',
  plugins: {
    // Native HTTP on Android/iOS: API calls bypass WebView CORS, so the app
    // works against the current server without waiting for a server deploy.
    CapacitorHttp: { enabled: true },
  },
  android: {
    allowMixedContent: false,
  },
  ios: {
    contentInset: 'automatic',
  },
};

export default config;
