import { BLOG_INDEX_PATH } from '@/content/blog/constants';
import { buildBlogIndexPageSeo, buildBlogPostPageSeo } from '@/content/blog/seo';
import { getPublishedBlogPostBySlug, getPublishedBlogPosts } from '@/content/blog/registry';
import { getRouteByPath } from '@/routes';

const NOT_FOUND_ANALYTICS_PATH = '/404.html';
const NOT_FOUND_MEASUREMENT_PAGE_TITLE = 'Página no encontrada | Dinamic Systems';

export function normalizePathname(pathname: string): string {
  if (pathname === '/') return '/';
  return pathname.endsWith('/') ? pathname.slice(0, -1) : pathname;
}

/** Canonical analytics path for consent / contact measurement (published routes + blog only). */
export function resolveAnalyticsPagePath(pathname: string): string {
  const route = getRouteByPath(pathname);
  if (route) return route.path;
  const normalized = normalizePathname(pathname);
  if (normalized === BLOG_INDEX_PATH) return BLOG_INDEX_PATH;
  const slug = normalized.match(/^\/blog\/([^/]+)$/)?.[1];
  if (slug && getPublishedBlogPostBySlug(slug)) return `/blog/${slug}`;
  return NOT_FOUND_ANALYTICS_PATH;
}

/** Page title for SPA / GA4 measurement (matches prerendered `<title>` sources). */
export function resolveMeasurementPageTitle(pathname: string): string {
  const route = getRouteByPath(pathname);
  if (route) return route.seo.title;
  const normalized = normalizePathname(pathname);
  if (normalized === BLOG_INDEX_PATH) {
    return buildBlogIndexPageSeo(getPublishedBlogPosts()).title;
  }
  const slug = normalized.match(/^\/blog\/([^/]+)$/)?.[1];
  if (slug) {
    const post = getPublishedBlogPostBySlug(slug);
    if (post) return buildBlogPostPageSeo(post).title;
  }
  return NOT_FOUND_MEASUREMENT_PAGE_TITLE;
}