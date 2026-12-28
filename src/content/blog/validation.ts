import { z } from 'zod';

export const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

const isoDate = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'must be YYYY-MM-DD')
  .refine((value) => {
    const [y, m, d] = value.split('-').map(Number);
    const dt = new Date(Date.UTC(y, m - 1, d));
    return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
  }, 'invalid calendar date');

export const blogFrontmatterSchema = z
  .object({
    slug: z
      .string()
      .min(1)
      .max(80)
      .regex(SLUG_PATTERN, 'slug must be lowercase kebab-case (a-z0-9 and hyphens)'),
    title: z.string().min(1).max(200),
    summary: z.string().min(1).max(500),
    metaTitle: z.string().min(1).max(120),
    metaDescription: z.string().min(1).max(320),
    heroImage: z.string().min(1).optional(),
    heroImageAlt: z.string().min(1).max(240).optional(),
    publishedAt: isoDate,
    updatedAt: isoDate,
    status: z.enum(['published', 'draft']),
  })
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
  });

export type ParsedFrontmatter = z.infer<typeof blogFrontmatterSchema>;