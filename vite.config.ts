import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

// mode "app" builds the bundled frontend for the mobile/desktop apps
// (Capacitor + Electron) with relative asset paths; the default build is
// the website served by the Cloudflare Worker.
export default defineConfig(({ mode }) => ({
  base: mode === 'app' ? './' : '/',
  plugins: [react(), tailwindcss()],
  build: {
    outDir: 'dist',
    target: ['chrome90', 'edge90', 'firefox90', 'safari15'],
  },
  server: {
    proxy: {
      '/api': 'http://localhost:8787',
    },
  },
}));
