/**
 * Deterministic SSG prerender via Vite SSR (`renderToString` + preload de lazy home).
 * Generates one HTML file per entry in `publishedRoutes` plus `dist/404.html`.
 */
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createServer, type ViteDevServer } from 'vite';
import { BLOG_INDEX_PATH, BLOG_INDEX_SEO } from '../src/content/blog/constants.ts';
import { getPublishedBlogPosts } from '../src/content/blog/registry.ts';
import { buildBlogIndexPageSeo, buildBlogPostPageSeo } from '../src/content/blog/seo.ts';
import { interiorContentByRouteId } from '../src/content/registry.ts';
import { getSitemapLocs, publishedRoutes } from '../src/routes.ts';
import { toPageSeo } from '../src/seo/pageSeo.ts';
import { serializePageHead } from '../src/seo/serializePageHead.ts';
import { pruneUnpublishedBlogPostHtml } from './lib/blogDist.ts';
import { applyPrerender, htmlContainsVisibleSubstring } from './lib/prerenderHtml.ts';
import { defaultOgImage } from '../src/seo/types.ts';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, '..');
const distDir = path.join(root, 'dist');

type RenderModule = {
  render: (url: string) => string | Promise<string>;
};

type ViteManifestEntry = {
  file: string;
  src?: string;
  css?: string[];
  imports?: string[];
};

const SSR_STREAMING_MARKERS =
  /\$RC\(|\$RB\.|hidden id="S:|"\$~"|<!--\/\$-->|does not support Suspense|<template data-ds-/
;

type ViteManifest = Record<string, ViteManifestEntry>;

function assertRenderModule(mod: unknown): asserts mod is RenderModule {
  if (typeof mod !== 'object' || mod === null || typeof (mod as RenderModule).render !== 'function') {
    throw new Error(
      'prerender: SSR module must export render(url: string) => string (got invalid module from entry-server)',
    );
  }
}

async function loadClientManifest(): Promise<ViteManifest> {
  const candidates = [path.join(distDir, '.vite', 'manifest.json'), path.join(distDir, 'manifest.json')];
  for (const candidate of candidates) {
    try {
      const raw = await fs.readFile(candidate, 'utf-8');
      return JSON.parse(raw) as ViteManifest;
    } catch {
      // try next
    }
  }
  throw new Error('prerender: Vite client manifest.json not found (enable build.manifest)');
}

function collectManifestStyles(manifest: ViteManifest, entryKey: string): string[] {
  const hrefs: string[] = [];
  const seenKeys = new Set<string>();
  function walk(key: string): void {
    if (seenKeys.has(key)) return;
    seenKeys.add(key);
    const entry = manifest[key];
    if (!entry) return;
    for (const cssFile of entry.css ?? []) {
      const url = cssFile.startsWith('/') ? cssFile : `/${cssFile}`;
      if (!hrefs.includes(url)) hrefs.push(url);
    }
    for (const imp of entry.imports ?? []) walk(imp);
  }
  walk(entryKey);
  return hrefs;
}

function homeBelowFoldManifestKey(manifest: ViteManifest): string | undefined {
  return Object.keys(manifest).find((key) => key.replace(/\\/g, '/').endsWith('homeBelowFold.tsx'));
}

function collectStylesheetHrefs(html: string): Set<string> {
  const hrefs = new Set<string>();
  const patterns = [
    /<link[^>]+rel=["']stylesheet["'][^>]+href=["']([^"']+)["']/gi,
    /<link[^>]+href=["']([^"']+)["'][^>]+rel=["']stylesheet["']/gi,
  ];
  for (const pattern of patterns) {
    let match = pattern.exec(html);
    while (match) {
      hrefs.add(match[1]);
      match = pattern.exec(html);
    }
  }
  return hrefs;
}

function appendStylesheetLinks(template: string, headHtml: string, hrefs: string[]): string {
  if (hrefs.length === 0) return headHtml;
  const existing = collectStylesheetHrefs(`${template}\n${headHtml}`);
  const unique = hrefs.filter((href) => !existing.has(href));
  if (unique.length === 0) return headHtml;
  const links = unique.map((href) => `<link rel="stylesheet" crossorigin href="${href}">`).join('\n');
  return `${headHtml}\n${links}`;
}

function rewriteSrcAssetUrls(html: string, manifest: ViteManifest): string {
  const bySrc = new Map<string, string>();
  for (const entry of Object.values(manifest)) {
    if (entry.src?.startsWith('src/assets/') && entry.file) {
      bySrc.set(`/${entry.src}`, `/${entry.file}`);
    }
  }

  return html.replace(/\/src\/assets\/[^"'\s>]+/g, (match) => {
    const mapped = bySrc.get(match);
    if (!mapped) {
      throw new Error(`prerender: no manifest mapping for ${match}`);
    }
    return mapped;
  });
}

async function writeSitemap(): Promise<void> {
  const locs = getSitemapLocs();
  const body = locs.map((loc) => `  <url>\n    <loc>${loc}</loc>\n  </url>`).join('\n');
  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${body}
</urlset>
`;
  await fs.writeFile(path.join(distDir, 'sitemap.xml'), xml, 'utf-8');
}

async function resolveOutFile(loc: string): Promise<string> {
  if (loc === '/') return path.join(distDir, 'index.html');
  const rel = loc.replace(/^\//, '').replace(/\/$/, '');
  const dir = path.join(distDir, rel);
  await fs.mkdir(dir, { recursive: true });
  return path.join(dir, 'index.html');
}

async function writePage(mod: RenderModule, template: string, manifest: ViteManifest, urlPath: string, outFile: string, headHtml: string, expectH1Substring?: string) {
  const appHtmlRaw = await Promise.resolve(mod.render(urlPath));
  if (typeof appHtmlRaw !== 'string') {
    throw new Error(`prerender: render(${urlPath}) must return a string`);
  }
  const appHtml = rewriteSrcAssetUrls(appHtmlRaw, manifest);
  if (!appHtml.includes('<h1')) {
    throw new Error(`prerender: missing H1 for ${urlPath}`);
  }
  if (expectH1Substring && !htmlContainsVisibleSubstring(appHtml, expectH1Substring)) {
    throw new Error(`prerender: H1/content mismatch for ${urlPath} (expected substring: ${expectH1Substring})`);
  }
  if (appHtml.includes('/src/assets/')) {
    throw new Error(`prerender: unresolved /src/assets/ URLs remain in ${urlPath}`);
  }
  if (SSR_STREAMING_MARKERS.test(appHtml)) {
    throw new Error(`prerender: streaming relocation markers in ${urlPath} (expected static renderToString)`);
  }
  let pageHead = headHtml;
  if (urlPath === '/') {
    const belowFoldKey = homeBelowFoldManifestKey(manifest);
    if (!belowFoldKey) {
      throw new Error('prerender: home below-fold chunk missing from Vite manifest (src/components/sections/homeBelowFold.tsx)');
    }
    const belowFoldStyles = collectManifestStyles(manifest, belowFoldKey);
    if (belowFoldStyles.length === 0) {
      throw new Error('prerender: home below-fold CSS missing from Vite manifest');
    }
    pageHead = appendStylesheetLinks(template, pageHead, belowFoldStyles);
  }
  const page = applyPrerender(template, appHtml, pageHead);
  await fs.mkdir(path.dirname(outFile), { recursive: true });
  await fs.writeFile(outFile, page, 'utf-8');
  console.log(`[prerender] wrote ${path.relative(root, outFile)}`);
}

async function prerender(): Promise<void> {
  const template = await fs.readFile(path.join(distDir, 'index.html'), 'utf-8');

  let vite: ViteDevServer | undefined;
  try {
    vite = await createServer({
      root,
      mode: 'production',
      server: { middlewareMode: true },
      appType: 'custom',
      define: {
        'process.env.NODE_ENV': JSON.stringify('production'),
      },
    });

    const loaded: unknown = await vite.ssrLoadModule('/src/entry-server.tsx');
    assertRenderModule(loaded);
    const mod: RenderModule = loaded;
    const manifest = await loadClientManifest();

    for (const route of publishedRoutes) {
      const content = interiorContentByRouteId[route.id];
      const seo = toPageSeo(route, content);
      const headHtml = serializePageHead(seo);
      const expect = route.pageType === 'home' ? 'Inventarios físicos para depósitos' : content?.h1.slice(0, 24);
      await writePage(mod, template, manifest, route.path, await resolveOutFile(route.loc), headHtml, expect);
    }

    const notFoundHead = serializePageHead({
      title: 'Página no encontrada | Dinamic Systems',
      description: 'La página solicitada no existe o fue movida. Volvé al inicio o explorá nuestros servicios.',
      canonicalPath: '/404',
      robots: 'noindex, follow',
      ogType: 'website',
      ogImage: defaultOgImage,
    });
    await writePage(
      mod,
      template,
      manifest,
      '/__not_found_prerender__',
      path.join(distDir, '404.html'),
      notFoundHead,
      'No encontramos',
    );

    const blogPosts = getPublishedBlogPosts();
    const blogDistDir = path.join(distDir, 'blog');
    await pruneUnpublishedBlogPostHtml(blogDistDir, new Set(blogPosts.map((p) => p.slug)));
    const blogIndexHead = serializePageHead(buildBlogIndexPageSeo(blogPosts));
    await writePage(
      mod,
      template,
      manifest,
      BLOG_INDEX_PATH,
      await resolveOutFile('/blog/'),
      blogIndexHead,
      BLOG_INDEX_SEO.h1,
    );

    for (const post of blogPosts) {
      const headHtml = serializePageHead(buildBlogPostPageSeo(post));
      await writePage(mod, template, manifest, post.path, await resolveOutFile(post.loc), headHtml, post.title.slice(0, 24));
    }

    await writeSitemap();
    console.log('[prerender] wrote dist/sitemap.xml');

    const htaccessSrc = path.join(root, 'public', '.htaccess');
    const htaccessDest = path.join(distDir, '.htaccess');
    await fs.copyFile(htaccessSrc, htaccessDest);
    console.log('[prerender] wrote dist/.htaccess');
  } finally {
    await vite?.close();
  }
}

prerender().catch((err: unknown) => {
  console.error('[prerender] failed', err);
  process.exit(1);
});
