import react from '@vitejs/plugin-react';
import { cloudflare } from '@cloudflare/vite-plugin';
import { VitePWA } from 'vite-plugin-pwa';
import { defineConfig } from 'vite';

export default defineConfig({
  plugins: [
    react(),
    cloudflare(),
    VitePWA({
      registerType: 'autoUpdate',
      manifest: {
        name: 'Casa',
        short_name: 'Casa',
        description: 'Private household operating system',
        theme_color: '#f6f5f2',
        background_color: '#f6f5f2',
        display: 'standalone',
        start_url: '/',
        icons: [
          { src: '/icons/casa-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
          { src: '/icons/casa-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
          {
            src: '/icons/casa-maskable-192.png',
            sizes: '192x192',
            type: 'image/png',
            purpose: 'maskable'
          },
          {
            src: '/icons/casa-maskable-512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable'
          }
        ]
      },
      workbox: {
        navigateFallback: '/index.html',
        navigateFallbackDenylist: [/^\/api\//, /^\/mcp(?:\/|$)/],
        runtimeCaching: []
      }
    })
  ]
});
