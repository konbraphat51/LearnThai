// Vite configuration: Vue SFCs, PWA (offline + installable), optional HTTPS for testing on phones.
import basicSsl from '@vitejs/plugin-basic-ssl';
import vue from '@vitejs/plugin-vue';
import { defineConfig } from 'vitest/config';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig(({ mode }) => ({
  base: './',
  plugins: [
    vue(),
    ...(mode === 'phone' ? [basicSsl()] : []),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['Icons/AppleTouchIcon.png', 'Icons/Favicon.svg'],
      manifest: {
        name: 'LearnThai',
        short_name: 'LearnThai',
        description: 'Skill-based adaptive Thai learning',
        lang: 'en',
        start_url: './',
        scope: './',
        display: 'standalone',
        orientation: 'portrait',
        background_color: '#f7f5f0',
        theme_color: '#2f5d8a',
        icons: [
          { src: 'Icons/Icon192.png', sizes: '192x192', type: 'image/png' },
          { src: 'Icons/Icon512.png', sizes: '512x512', type: 'image/png' },
          { src: 'Icons/IconMaskable512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,webmanifest}', 'ContentPacks/**/*.json'],
        maximumFileSizeToCacheInBytes: 5 * 1024 * 1024,
        runtimeCaching: [{ urlPattern: /ContentPacks\/.*\.(mp3|m4a|ogg|wav)$/, handler: 'CacheFirst', options: { cacheName: 'pack-audio', expiration: { maxEntries: 5000 } } }],
      },
    }),
  ],
  server: { host: mode === 'phone' ? true : undefined },
  test: {
    environment: 'happy-dom',
    include: ['Tests/**/*.test.ts'],
  },
}));
