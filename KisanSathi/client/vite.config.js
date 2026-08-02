import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  plugins: [
    react(),
    // Offline support: precaches the app shell so the UI loads with no
    // connection, and runtime-caches API GET requests (weather, crops,
    // schemes, notifications, chat history…) so the last-seen data is still
    // visible offline. Mutating requests are NOT cached here — those are
    // queued client-side (see src/lib/outbox.js) and flushed when back online.
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['favicon.svg'],
      manifest: {
        name: 'KisanSathi',
        short_name: 'KisanSathi',
        description: 'Smart agriculture guidance, in your language.',
        theme_color: '#16a34a',
        background_color: '#fafaf9',
        display: 'standalone',
        start_url: '/',
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,ico}'],
        navigateFallback: '/index.html',
        navigateFallbackDenylist: [/^\/api/, /^\/uploads/, /^\/ml/],
        runtimeCaching: [
          {
            // Read-only advisory/reference data: serve the cached copy
            // instantly and refresh it in the background when online.
            urlPattern: ({ url, request }) =>
              request.method === 'GET' &&
              url.pathname.startsWith('/api/') &&
              /\/(weather|crops|schemes|notifications|marketplace|chat\/history|farms|admin)(\/|$|\?)/.test(url.pathname),
            handler: 'StaleWhileRevalidate',
            options: {
              cacheName: 'kisansathi-api-cache',
              expiration: { maxEntries: 200, maxAgeSeconds: 60 * 60 * 24 * 3 },
              cacheableResponse: { statuses: [0, 200] },
            },
          },
          {
            urlPattern: ({ request }) => request.destination === 'image',
            handler: 'CacheFirst',
            options: {
              cacheName: 'kisansathi-images',
              expiration: { maxEntries: 100, maxAgeSeconds: 60 * 60 * 24 * 14 },
            },
          },
        ],
      },
      devOptions: { enabled: false },
    }),
  ],
  server: {
    port: 5173,
    proxy: {
      '/api': {
        target: 'http://localhost:5000',
        changeOrigin: true,
      },
      '/uploads': {
        target: 'http://localhost:5000',
        changeOrigin: true,
      },
    },
  },
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: ['./src/test/setup.js'],
    css: false,
  },
});
