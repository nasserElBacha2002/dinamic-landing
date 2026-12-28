/** Post shape embedded in the production bundle (published only). */
export type BlogPost = {
  slug: string;
  title: string;
  summary: string;
  metaTitle: string;
  metaDescription: string;
  heroImage?: string;
  heroImageAlt?: string;
  publishedAt: string;
  updatedAt: string;
  bodyHtml: string;
  loc: string;
  path: string;
};

export type BlogPostStatus = 'published' | 'draft';

/** Parsed from markdown on disk (includes drafts; not shipped to the client bundle). */
export type ParsedBlogPost = BlogPost & {
  status: BlogPostStatus;
  sourcePath: string;
};