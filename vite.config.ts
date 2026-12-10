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
    {
      name: 'ds-modulepreload-entry',
      enforce: 'post',
      transformIndexHtml(html) {
        const match = html.match(/<script type="module" crossorigin src="(\/assets\/[^"]+\.js)"><\/script>/);
        if (!match || html.includes('rel="modulepreload"')) return html;
        const tag = `    <link rel="modulepreload" crossorigin href="${match[1]}">\n`;
        return html.replace(match[0], `${tag}${match[0]}`);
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
    // Needed so prerender can map /src/assets/* → hashed /assets/* for Hostinger.
    manifest: true,
  },
  ssr: {
    // Bundle Mantine/Framer for SSR so CSS-in-JS and ESM resolve cleanly during prerender.
    noExternal: ['@mantine/core', '@mantine/hooks', '@mantine/notifications', 'framer-motion', '@emotion/react'],
  },
}));
