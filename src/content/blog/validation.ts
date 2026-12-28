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

export const HTTPS_IMAGE_PATTERN = /^https:\/\/[^\s]+$/i;
export const BLOG_PUBLIC_IMAGE_PATTERN = /^\/blog\/[^?\s#]+$/;

export function isAllowedHeroImage(value: string): boolean {
  if (HTTPS_IMAGE_PATTERN.test(value)) return true;
  return BLOG_PUBLIC_IMAGE_PATTERN.test(value);
}

export function assertHeroImageExists(value: string, publicDir: string): void {
  if (!isAllowedHeroImage(value)) {
    throw new Error(`heroImage must be https://… or /blog/… path under public/blog/ (got ${value})`);
  }
  if (HTTPS_IMAGE_PATTERN.test(value)) return;
  const rel = value.replace(/^\//, '');
  const abs = path.join(publicDir, rel);
  if (!fs.existsSync(abs)) {
    throw new Error(`heroImage file missing under public/: ${rel}`);
  }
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