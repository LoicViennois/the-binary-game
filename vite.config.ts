import { execSync } from 'node:child_process';

import tailwindcss from '@tailwindcss/vite';
import { tanstackRouter } from '@tanstack/router-plugin/vite';
import react from '@vitejs/plugin-react';
import { defineConfig, type Plugin } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';

function resolveCommitSha(): string {
  if (process.env.VERCEL_GIT_COMMIT_SHA) {
    return process.env.VERCEL_GIT_COMMIT_SHA;
  }
  try {
    return execSync('git rev-parse HEAD', { encoding: 'utf8' }).trim();
  } catch {
    return 'dev';
  }
}

const iconSizes = [72, 96, 128, 144, 152, 192, 384, 512];

// Drops the Umami page view of a reload made by an update (see
// src/lib/auto-reload.ts), and only that one. Vercel Analytics may consume the
// root attribute first, hence the second flag.
const umamiBeforeSendScript = `
(function () {
  var skippedAutoReload = false;
  window.umamiBeforeSend = function (type, payload) {
    if (!skippedAutoReload && type === 'event' && !payload.name &&
        (document.documentElement.dataset.autoReload !== undefined ||
          window.__wasAutoReload)) {
      skippedAutoReload = true;
      return false;
    }
    return payload;
  };
})();
`;

/** Adds the Umami tracker to Vercel production builds only. */
function umami(): Plugin {
  return {
    name: 'umami',
    apply: 'build',
    transformIndexHtml() {
      if (process.env.VERCEL_ENV !== 'production') {
        return [];
      }
      return [
        {
          tag: 'script',
          children: umamiBeforeSendScript,
          injectTo: 'head',
        },
        {
          tag: 'script',
          attrs: {
            defer: true,
            src: 'https://track.loicviennois.com/script.js',
            'data-website-id': 'f38a02d2-cdfc-4a4d-aed9-3205d8b8e793',
            'data-domains': 'binary.loicviennois.com',
            'data-performance': 'true',
            'data-do-not-track': 'true',
            'data-before-send': 'umamiBeforeSend',
          },
          injectTo: 'head',
        },
      ];
    },
  };
}

export default defineConfig({
  define: {
    __COMMIT_SHA__: JSON.stringify(resolveCommitSha()),
  },
  plugins: [
    // Must come before the React plugin
    tanstackRouter({ target: 'react', autoCodeSplitting: true }),
    react(),
    tailwindcss(),
    umami(),
    VitePWA({
      // Registered from src/lib/update.ts, which activates an update once the
      // page is hidden rather than on the spot.
      registerType: 'prompt',
      injectRegister: false,
      includeAssets: ['favicon.svg', 'favicon.64.png', 'apple-touch-icon.png'],
      manifest: {
        name: 'The Binary Game',
        short_name: 'Binary Game',
        theme_color: '#11141b',
        background_color: '#11141b',
        display: 'standalone',
        scope: '/',
        start_url: '/',
        icons: [
          ...iconSizes.map((size) => ({
            src: `icons/icon-${size}x${size}.png`,
            sizes: `${size}x${size}`,
            type: 'image/png',
            purpose: 'any',
          })),
          {
            src: 'icons/maskable-512x512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable',
          },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,png,svg,woff2}'],
        navigateFallback: '/index.html',
      },
    }),
  ],
});
