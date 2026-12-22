import { defineConfig } from 'vite';
import viteReact from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

/**
 * Offline / Android (Capacitor) build — intentionally NOT the web config.
 *
 * Differences from vite.config.ts:
 *   • no tanstackStart() and no nitro() → no server bundle at all
 *   • base './'                        → asset URLs resolve under file:// in a WebView
 *   • single static HTML entry         → capacitor-www/index.html
 *
 * Output `capacitor-www/` is what Capacitor copies into the APK's webDir.
 * public/ (cards, arena, data, characters) is emitted alongside it, so the
 * whole game ships inside the app and needs no network permission.
 */
export default defineConfig({
  root: __dirname,
  base: './',
  plugins: [tailwindcss(), viteReact()],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, 'src'),
    },
  },
  build: {
    outDir: 'capacitor-www',
    emptyOutDir: true,
    assetsDir: 'assets',
    // Card art and arena layers are already compressed formats (webp/jpg);
    // inlining them as data URLs would bloat the JS far past the WebView limit.
    assetsInlineLimit: 4096,
    sourcemap: false,
    rollupOptions: {
      input: path.resolve(__dirname, 'standalone.html'),
      output: {
        // One chunk keeps file:// loading trivial on Android and avoids
        // dynamic-import path resolution quirks in the WebView.
        manualChunks: undefined,
      },
    },
  },
});
