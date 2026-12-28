import matter from 'gray-matter';
import { markdownToSafeHtml } from '@/content/blog/markdown';
import type { BlogPost } from '@/content/blog/types';
import { blogFrontmatterSchema } from '@/content/blog/validation';

function normalizeFrontmatter(data: Record<string, unknown>): Record<string, unknown> {
  const normalized = { ...data };
  for (const key of ['publishedAt', 'updatedAt'] as const) {
    const value = normalized[key];
    if (value instanceof Date) {
      normalized[key] = value.toISOString().slice(0, 10);
    }
  }
  return normalized;
}

export function parseBlogMarkdownFile(sourcePath: string, raw: string): BlogPost {
  const { content: markdownBody, data } = matter(raw);
  const parsed = blogFrontmatterSchema.safeParse(normalizeFrontmatter(data as Record<string, unknown>));
  if (!parsed.success) {
    const detail = parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; ');
    throw new Error(`blog: invalid frontmatter in ${sourcePath}: ${detail}`);
  }
  const fm = parsed.data;
  const bodyHtml = markdownToSafeHtml(markdownBody);
  if (fm.status === 'published' && !bodyHtml) {
    throw new Error(`blog: published post ${sourcePath} has empty body after sanitization`);
  }

  return {
    ...fm,
    sourcePath,
    bodyHtml,
    loc: `/blog/${fm.slug}/`,
    path: `/blog/${fm.slug}`,
  };
}

export function parseBlogCorpus(entries: Array<{ sourcePath: string; raw: string }>): BlogPost[] {
  const slugs = new Map<string, string>();
  const posts: BlogPost[] = [];

  for (const entry of entries) {
    const post = parseBlogMarkdownFile(entry.sourcePath, entry.raw);
    const previous = slugs.get(post.slug);
    if (previous) {
      throw new Error(`blog: duplicate slug "${post.slug}" in ${previous} and ${post.sourcePath}`);
    }
    slugs.set(post.slug, post.sourcePath);
    posts.push(post);
  }

  return posts.sort((a, b) => b.publishedAt.localeCompare(a.publishedAt));
}