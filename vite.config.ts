import { readFileSync } from 'node:fs'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'

const pkg = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8')) as { version: string }

// https://vite.dev/config/
export default defineConfig({
  define: {
    __APP_VERSION__: JSON.stringify(pkg.version),
  },
  plugins: [
    react(),
    VitePWA({
      // a new version waits until src/App.tsx finds a screen where a reload interrupts nothing
      registerType: 'prompt',
      strategies: 'generateSW',
      // registered from src/main.tsx via virtual:pwa-register
      injectRegister: false,
      // public/ files are already matched by workbox.globPatterns below — avoid duplicate precache entries
      includeAssets: [],
      includeManifestIcons: false,
      manifest: {
        name: 'SehatKit — health screening for everyone',
        short_name: 'SehatKit',
        description:
          'Free, offline health screening with just a phone: eyes, hearing, colour vision, child breathing and heart rate. Screening, not diagnosis.',
        lang: 'en',
        start_url: './',
        scope: './',
        display: 'standalone',
        orientation: 'portrait',
        theme_color: '#0B5D56',
        background_color: '#F3EFE6',
        categories: ['health', 'medical', 'utilities'],
        icons: [
          { src: 'pwa-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
          { src: 'pwa-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
          { src: 'pwa-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
          { src: 'favicon.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'any' },
        ],
      },
      workbox: {
        // precache everything: the app must work fully offline after the first visit
        globPatterns: ['**/*'],
        globIgnores: ['**/manifest.webmanifest'], // added by the plugin itself
        maximumFileSizeToCacheInBytes: 8 * 1024 * 1024,
        navigateFallback: 'index.html',
        cleanupOutdatedCaches: true,
        clientsClaim: true,
      },
    }),
  ],
})
