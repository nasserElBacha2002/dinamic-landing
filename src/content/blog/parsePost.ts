import matter from 'gray-matter';
import { markdownToSafeHtml } from '@/content/blog/markdown';
import type { ParsedBlogPost } from '@/content/blog/types';
import { blogFrontmatterSchema, normalizeAndValidateHeroImage } from '@/content/blog/validation';

const PLAIN_YAML_FRONTMATTER = /^---(?:\r?\n)([\s\S]*?)\r?\n---(?:\r?\n|$)/;

export function assertPlainYamlFrontmatter(raw: string, sourcePath: string): { body: string; data: unknown } {
  if (!raw.startsWith('---')) {
    throw new Error(`blog: ${sourcePath} must start with YAML frontmatter (---)`);
  }
  const firstLine = raw.split(/\r?\n/, 1)[0] ?? '';
  if (firstLine !== '---') {
    throw new Error(`blog: ${sourcePath} frontmatter must be plain YAML (---), not ${firstLine}`);
  }
  const match = raw.match(PLAIN_YAML_FRONTMATTER);
  if (!match) {
    throw new Error(`blog: ${sourcePath} has malformed YAML frontmatter fence`);
  }
  const yamlOnly = `---\n${match[1]}\n---\n`;
  const { data } = matter(yamlOnly, {
    engines: {
      javascript: {
        parse: () => {
          throw new Error('JavaScript frontmatter is not allowed');
        },
        stringify: () => {
          throw new Error('JavaScript frontmatter is not allowed');
        },
      },
    },
  });
  const body = raw.slice(match[0].length);
  return { body, data };
}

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

export function parseBlogMarkdownFile(
  sourcePath: string,
  raw: string,
  opts?: { publicDir?: string },
): ParsedBlogPost {
  const { body: markdownBody, data } = assertPlainYamlFrontmatter(raw, sourcePath);
  const parsed = blogFrontmatterSchema.safeParse(normalizeFrontmatter(data as Record<string, unknown>));
  if (!parsed.success) {
    const detail = parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; ');
    throw new Error(`blog: invalid frontmatter in ${sourcePath}: ${detail}`);
  }
  const fm = parsed.data;
  let heroImage: string | undefined;
  if (fm.heroImage) {
    const publicDir = opts?.publicDir;
    if (!publicDir) {
      throw new Error(`blog: heroImage validation requires publicDir for ${sourcePath}`);
    }
    heroImage = normalizeAndValidateHeroImage(fm.heroImage, publicDir);
  }
  const bodyHtml = markdownToSafeHtml(markdownBody);
  if (fm.status === 'published' && !bodyHtml) {
    throw new Error(`blog: published post ${sourcePath} has empty body after sanitization`);
  }

  return {
    ...fm,
    heroImage,
    sourcePath,
    bodyHtml,
    loc: `/blog/${fm.slug}/`,
    path: `/blog/${fm.slug}`,
  };
}

export function parseBlogCorpus(
  entries: Array<{ sourcePath: string; raw: string }>,
  opts?: { publicDir?: string },
): ParsedBlogPost[] {
  const slugs = new Map<string, string>();
  const posts: ParsedBlogPost[] = [];

  for (const entry of entries) {
    const post = parseBlogMarkdownFile(entry.sourcePath, entry.raw, opts);
    const previous = slugs.get(post.slug);
    if (previous) {
      throw new Error(`blog: duplicate slug "${post.slug}" in ${previous} and ${post.sourcePath}`);
    }
    slugs.set(post.slug, post.sourcePath);
    posts.push(post);
  }

  return posts.sort((a, b) => b.publishedAt.localeCompare(a.publishedAt));
}