import path from 'path';
import { fileURLToPath } from 'url';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';
import { injectGtmIntoHtml, resolveGtmContainerId } from './src/lib/analytics/gtmSnippets';
import { INLINE_FONT_FACE_CSS } from './src/lib/fonts/fontFaceCss';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

export default defineConfig(({ mode }) => ({
  plugins: [
    react(),
    {
      name: 'ds-inline-font-faces',
      transformIndexHtml(html) {
        if (!html.includes('id="ds-font-faces"')) return html;
        return html.replace(
          /<style id="ds-font-faces">\s*<\/style>/,
          `<style id="ds-font-faces">\n${INLINE_FONT_FACE_CSS}\n    </style>`,
        );
      },
    },
    {
      name: 'ds-gtm-html',
      transformIndexHtml(html) {
        const containerId = resolveGtmContainerId(mode, process.env);
        if (!containerId) return html;
        return injectGtmIntoHtml(html, containerId, mode);
      },
    },
  ],
  // Multipage SSG: do not fall back unknown URLs to dist/index.html (would mismatch 404.html).
  appType: 'mpa',
  resolve: {
    alias: {
      '@': path.resolve(__dirname, 'src'),
    },
  },
  build: {
    // main.tsx uses top-level await so preload runs before hydration on direct / visits.
    target: 'es2022',
    // Needed so prerender can map /src/assets/* → hashed /assets/* for Hostinger.
    manifest: true,
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('framer-motion')) return 'motion';
        },
      },
    },
  },
  ssr: {
    // Bundle Mantine/Framer for SSR so CSS-in-JS and ESM resolve cleanly during prerender.
    noExternal: ['@mantine/core', '@mantine/hooks', '@mantine/notifications', 'framer-motion', '@emotion/react'],
  },
}));
