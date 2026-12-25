import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import { defineConfig } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig(() => {
  const rawBase = (process.env.VITE_BASE_PATH || '/').trim();
  const basePath =
    rawBase === '/'
      ? '/'
      : `/${rawBase.replace(/^\/+|\/+$/g, '')}/`;
  const withBase = (assetPath: string) =>
    `${basePath}${assetPath.replace(/^\/+/, '')}`;

  return {
    base: basePath,
    plugins: [
      react(),
      tailwindcss(),
      VitePWA({
        registerType: 'autoUpdate',
        includeAssets: [
          'favicon.ico',
          'icon.svg',
          'apple-touch-icon.png',
          'pwa-192x192.png',
          'pwa-512x512.png',
          'pwa-maskable-512x512.png',
          'screenshot-mobile.png',
          'screenshot-wide.png',
        ],
        manifest: {
          id: basePath,
          name: 'Hey Yoo',
          short_name: 'Hey Yoo',
          description:
            'Chats, voice and video calls with the people you care about — all in one place.',
          lang: 'en',
          dir: 'ltr',
          theme_color: '#115E59',
          background_color: '#F9F7F1',
          display: 'standalone',
          display_override: ['window-controls-overlay', 'standalone', 'minimal-ui'],
          orientation: 'any',
          start_url: basePath,
          scope: basePath,
          prefer_related_applications: false,
          categories: ['social', 'communication'],
          icons: [
            {
              src: withBase('pwa-192x192.png'),
              sizes: '192x192',
              type: 'image/png',
              purpose: 'any',
            },
            {
              src: withBase('pwa-512x512.png'),
              sizes: '512x512',
              type: 'image/png',
              purpose: 'any',
            },
            {
              src: withBase('pwa-maskable-512x512.png'),
              sizes: '512x512',
              type: 'image/png',
              purpose: 'maskable',
            },
          ],
          shortcuts: [
            {
              name: 'Open Chats',
              short_name: 'Chats',
              description: 'Go directly to your Hey Yoo chats and room',
              url: `${basePath}?autostart=1&tab=home`,
              icons: [{ src: withBase('pwa-192x192.png'), sizes: '192x192', type: 'image/png' }],
            },
            {
              name: 'JAIS AI',
              short_name: 'JAIS',
              description: 'Talk with JAIS multilingual AI',
              url: `${basePath}?autostart=1&overlay=jais`,
              icons: [{ src: withBase('pwa-192x192.png'), sizes: '192x192', type: 'image/png' }],
            },
            {
              name: 'Invite Friends',
              short_name: 'Invite',
              description: 'Send email or QR code invite',
              url: `${basePath}?autostart=1&overlay=invite`,
              icons: [{ src: withBase('pwa-192x192.png'), sizes: '192x192', type: 'image/png' }],
            },
          ],
          screenshots: [
            {
              src: withBase('screenshot-mobile.png'),
              sizes: '540x960',
              type: 'image/png',
              form_factor: 'narrow',
              label: 'Hey Yoo mobile chats and owned chat rooms',
            },
            {
              src: withBase('screenshot-wide.png'),
              sizes: '1280x720',
              type: 'image/png',
              form_factor: 'wide',
              label: 'Hey Yoo desktop messaging workspace',
            },
          ],
        },
        workbox: {
          cleanupOutdatedCaches: true,
          clientsClaim: true,
          skipWaiting: true,
          globPatterns: [
            '**/*.{js,css,html,ico,png,svg,jpg,jpeg,webp,woff,woff2,webmanifest}',
          ],
          maximumFileSizeToCacheInBytes: 5 * 1024 * 1024,
          navigateFallback: withBase('index.html'),
          navigateFallbackDenylist: [/^\/api\//],
          runtimeCaching: [
            {
              urlPattern: /^https:\/\/fonts\.googleapis\.com\/.*/i,
              handler: 'CacheFirst',
              options: {
                cacheName: 'google-fonts-cache',
                expiration: {
                  maxEntries: 10,
                  maxAgeSeconds: 60 * 60 * 24 * 365,
                },
                cacheableResponse: {
                  statuses: [0, 200],
                },
              },
            },
            {
              urlPattern: /^https:\/\/fonts\.gstatic\.com\/.*/i,
              handler: 'CacheFirst',
              options: {
                cacheName: 'gstatic-fonts-cache',
                expiration: {
                  maxEntries: 10,
                  maxAgeSeconds: 60 * 60 * 24 * 365,
                },
                cacheableResponse: {
                  statuses: [0, 200],
                },
              },
            },
            {
              urlPattern: ({ url }) => url.pathname.startsWith('/assets/'),
              handler: 'StaleWhileRevalidate',
              options: {
                cacheName: 'heyyoo-local-assets',
                expiration: {
                  maxEntries: 60,
                  maxAgeSeconds: 60 * 60 * 24 * 30,
                },
                cacheableResponse: {
                  statuses: [0, 200],
                },
              },
            },
          ],
        },
        devOptions: {
          enabled: true,
          type: 'module',
        },
      }),
      {
        name: 'copy-unbundled-src-assets',
        apply: 'build',
        closeBundle(error?: Error): void {
          if (error) {
            return;
          }
          const distDir = path.resolve(__dirname, 'dist');
          const srcAssets = path.resolve(__dirname, 'src/assets');
          const distAssets = path.resolve(distDir, 'src/assets');
          if (fs.existsSync(distDir) && fs.existsSync(srcAssets)) {
            fs.cpSync(srcAssets, distAssets, { recursive: true, force: true });
          }
        },
      },
    ],
    optimizeDeps: {
      include: ['react', 'react-dom', 'react-dom/client', 'lucide-react'],
    },
    resolve: {
      dedupe: ['react', 'react-dom'],
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    server: {
      hmr: process.env.DISABLE_HMR !== 'true',
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
