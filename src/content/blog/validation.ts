import fs from 'node:fs';
import path from 'node:path';
import { z } from 'zod';

export const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

const trimmed = (max: number, label: string) =>
  z
    .string()
    .trim()
    .min(1, `${label} is required`)
    .max(max);

const isoDate = z
  .string()
  .trim()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'must be YYYY-MM-DD')
  .refine((value) => {
    const [y, m, d] = value.split('-').map(Number);
    const dt = new Date(Date.UTC(y, m - 1, d));
    return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
  }, 'invalid calendar date');

const HERO_IMAGE_EXTENSIONS = new Set(['.avif', '.gif', '.jpeg', '.jpg', '.png', '.svg', '.webp']);

function normalizeHttpsHeroUrl(raw: string): string {
  const withScheme = /^https:\/\//i.test(raw) ? raw.replace(/^https:/i, 'https:') : raw;
  let url: URL;
  try {
    url = new URL(withScheme);
  } catch {
    throw new Error(`heroImage HTTPS URL is invalid (got ${raw})`);
  }
  if (url.protocol !== 'https:') {
    throw new Error(`heroImage must use https:// (got ${url.protocol})`);
  }
  if (!url.hostname) {
    throw new Error('heroImage HTTPS URL must have a hostname');
  }
  return url.href;
}

function assertLocalHeroImageUnderPublicBlog(heroPath: string, publicDir: string): string {
  if (heroPath.includes('..') || heroPath.includes('\\')) {
    throw new Error(`heroImage path must not contain .. or backslashes (got ${heroPath})`);
  }
  if (!/^\/blog\/[^?\s#]+$/i.test(heroPath)) {
    throw new Error(`heroImage local path must be /blog/… under public/blog/ (got ${heroPath})`);
  }
  const blogDir = path.join(publicDir, 'blog');
  const relativeUnderBlog = heroPath.replace(/^\/blog\//, '');
  if (!relativeUnderBlog || relativeUnderBlog.endsWith('/')) {
    throw new Error(`heroImage local path must point to a file under /blog/ (got ${heroPath})`);
  }

  const candidate = path.join(blogDir, relativeUnderBlog);
  if (!fs.existsSync(candidate)) {
    throw new Error(`heroImage file missing under public/blog/: ${relativeUnderBlog}`);
  }

  let resolvedFile: string;
  try {
    resolvedFile = fs.realpathSync(candidate);
  } catch {
    throw new Error(`heroImage cannot be resolved: ${heroPath}`);
  }

  let resolvedBlogRoot: string;
  try {
    resolvedBlogRoot = fs.realpathSync(blogDir);
  } catch {
    throw new Error('public/blog/ directory is missing or unreadable');
  }

  const underBlog =
    resolvedFile === resolvedBlogRoot || resolvedFile.startsWith(`${resolvedBlogRoot}${path.sep}`);
  if (!underBlog) {
    throw new Error(`heroImage must resolve inside public/blog/ (got ${heroPath})`);
  }

  const stat = fs.statSync(candidate);
  if (!stat.isFile()) {
    throw new Error(`heroImage must be a regular image file (got ${heroPath})`);
  }

  const ext = path.extname(resolvedFile).toLowerCase();
  if (!HERO_IMAGE_EXTENSIONS.has(ext) || path.basename(resolvedFile) === '.gitkeep') {
    throw new Error(`heroImage must be an image file under public/blog/ (got ${heroPath})`);
  }

  return heroPath;
}

/** Validates and returns canonical hero URL/path for bundle + Open Graph. */
export function normalizeAndValidateHeroImage(value: string, publicDir: string): string {
  const trimmedValue = value.trim();
  if (!trimmedValue) {
    throw new Error('heroImage cannot be empty');
  }
  if (/^https?:\/\//i.test(trimmedValue)) {
    return normalizeHttpsHeroUrl(trimmedValue);
  }
  return assertLocalHeroImageUnderPublicBlog(trimmedValue, publicDir);
}

function todayUtcIso(): string {
  return new Date().toISOString().slice(0, 10);
}

export const blogFrontmatterSchema = z
  .object({
    slug: trimmed(80, 'slug').regex(SLUG_PATTERN, 'slug must be lowercase kebab-case (a-z0-9 and hyphens)'),
    title: trimmed(200, 'title'),
    summary: trimmed(500, 'summary'),
    metaTitle: trimmed(120, 'metaTitle'),
    metaDescription: trimmed(320, 'metaDescription'),
    heroImage: z.string().trim().min(1).optional(),
    heroImageAlt: trimmed(240, 'heroImageAlt').optional(),
    publishedAt: isoDate,
    updatedAt: isoDate,
    status: z.enum(['published', 'draft']),
  })
  .strict()
  .superRefine((data, ctx) => {
    if (data.heroImage && !data.heroImageAlt?.trim()) {
      ctx.addIssue({
        code: 'custom',
        message: 'heroImageAlt is required when heroImage is set',
        path: ['heroImageAlt'],
      });
    }
    if (data.updatedAt < data.publishedAt) {
      ctx.addIssue({
        code: 'custom',
        message: 'updatedAt must not be before publishedAt',
        path: ['updatedAt'],
      });
    }
    if (data.status === 'published' && data.publishedAt > todayUtcIso()) {
      ctx.addIssue({
        code: 'custom',
        message: 'published posts cannot have a future publishedAt at build time',
        path: ['publishedAt'],
      });
    }
  });

export type ParsedFrontmatter = z.infer<typeof blogFrontmatterSchema>;