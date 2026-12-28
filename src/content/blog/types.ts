export type BlogPostStatus = 'published' | 'draft';

export type BlogPostFrontmatter = {
  slug: string;
  title: string;
  summary: string;
  metaTitle: string;
  metaDescription: string;
  heroImage?: string;
  heroImageAlt?: string;
  publishedAt: string;
  updatedAt: string;
  status: BlogPostStatus;
};

export type BlogPost = BlogPostFrontmatter & {
  /** Path relative to repo root for error messages */
  sourcePath: string;
  /** Sanitized HTML body */
  bodyHtml: string;
  /** Canonical directory path with trailing slash */
  loc: string;
  /** React Router path without trailing slash */
  path: string;
};