import { BLOG_INDEX_LOC, BLOG_INDEX_SEO } from '@/content/blog/constants';
import type { BlogPost } from '@/content/blog/types';
import { buildOrganizationReferenceNode } from '@/seo/organizationJsonLd';
import {
  buildBreadcrumbJsonLd,
  buildCollectionPageJsonLd,
  buildBlogPostingJsonLd,
  buildJsonLdGraph,
} from '@/seo/schemas';
import { absoluteUrl, defaultOgImage } from '@/seo/site';
import type { PageSeo } from '@/seo/types';

function resolvePostOgImage(post: BlogPost): string {
  if (!post.heroImage) return defaultOgImage;
  if (post.heroImage.startsWith('http://') || post.heroImage.startsWith('https://')) {
    return post.heroImage;
  }
  const path = post.heroImage.startsWith('/') ? post.heroImage : `/${post.heroImage}`;
  return absoluteUrl(path);
}

function blogIndexBreadcrumbs() {
  return [
    { name: 'Inicio', item: absoluteUrl('/') },
    { name: BLOG_INDEX_SEO.h1, item: absoluteUrl(BLOG_INDEX_LOC) },
  ];
}

function blogPostBreadcrumbs(post: BlogPost) {
  return [
    { name: 'Inicio', item: absoluteUrl('/') },
    { name: 'Blog', item: absoluteUrl(BLOG_INDEX_LOC) },
    { name: post.title, item: absoluteUrl(post.loc) },
  ];
}

export function buildBlogIndexPageSeo(posts: readonly BlogPost[]): PageSeo {
  const pageUrl = absoluteUrl(BLOG_INDEX_LOC);
  const hasPart = posts.map((post) => ({
    name: post.title,
    url: absoluteUrl(post.loc),
  }));

  return {
    title: BLOG_INDEX_SEO.metaTitle,
    description: BLOG_INDEX_SEO.metaDescription,
    canonicalPath: BLOG_INDEX_LOC,
    ogType: 'website',
    robots: 'index, follow',
    ogImage: defaultOgImage,
    twitterCard: 'summary_large_image',
    jsonLd: buildJsonLdGraph([
      buildOrganizationReferenceNode(),
      buildBreadcrumbJsonLd(blogIndexBreadcrumbs()),
      buildCollectionPageJsonLd({
        name: BLOG_INDEX_SEO.h1,
        description: BLOG_INDEX_SEO.metaDescription,
        url: pageUrl,
        hasPart,
      }),
    ]),
  };
}

export function buildBlogPostPageSeo(post: BlogPost): PageSeo {
  const pageUrl = absoluteUrl(post.loc);
  const ogImage = resolvePostOgImage(post);

  return {
    title: post.metaTitle || post.title,
    description: post.metaDescription,
    canonicalPath: post.loc,
    ogType: 'article',
    robots: 'index, follow',
    ogImage,
    twitterCard: 'summary_large_image',
    jsonLd: buildJsonLdGraph([
      buildOrganizationReferenceNode(),
      buildBreadcrumbJsonLd(blogPostBreadcrumbs(post)),
      buildBlogPostingJsonLd({
        headline: post.title,
        description: post.summary,
        url: pageUrl,
        datePublished: post.publishedAt,
        dateModified: post.updatedAt,
        image: ogImage,
      }),
    ]),
  };
}