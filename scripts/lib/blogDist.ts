import fs from 'node:fs/promises';
import path from 'node:path';
import type { BlogPost } from '../../src/content/blog/types.ts';

const LOCAL_BLOG_IMG_SRC = /src="(\/blog\/[^"?#]+)"/gi;

/** Local /blog/… image paths referenced by a published post (hero + inline body). */
export function collectLocalBlogImagePaths(post: BlogPost): string[] {
  const paths = new Set<string>();
  if (post.heroImage?.startsWith('/blog/')) paths.add(post.heroImage);
  if (post.bodyHtml) {
    for (const match of post.bodyHtml.matchAll(LOCAL_BLOG_IMG_SRC)) {
      const src = match[1];
      if (src) paths.add(src);
    }
  }
  return [...paths];
}

export function distFileForPublicPath(distDir: string, publicPath: string): string {
  const rel = publicPath.replace(/^\//, '');
  return path.join(distDir, rel);
}

/** Fail build when a published post references a missing file under dist/. */
export async function assertPublishedBlogImagesInDist(distDir: string, posts: readonly BlogPost[]): Promise<void> {
  const missing: string[] = [];
  for (const post of posts) {
    for (const publicPath of collectLocalBlogImagePaths(post)) {
      const abs = distFileForPublicPath(distDir, publicPath);
      try {
        const stat = await fs.stat(abs);
        if (!stat.isFile()) missing.push(`${publicPath} (not a file)`);
      } catch {
        missing.push(publicPath);
      }
    }
  }
  if (missing.length) {
    throw new Error(`[validate] missing blog image(s) in dist: ${missing.join(', ')}`);
  }
}

/**
 * Removes prerendered post HTML for slugs no longer published; keeps index.html and static assets.
 */
export async function pruneUnpublishedBlogPostHtml(distBlogDir: string, activeSlugs: ReadonlySet<string>): Promise<void> {
  let entries: import('node:fs').Dirent[];
  try {
    entries = await fs.readdir(distBlogDir, { withFileTypes: true });
  } catch (err) {
    const code = (err as NodeJS.ErrnoException).code;
    if (code === 'ENOENT') return;
    throw err;
  }

  for (const ent of entries) {
    if (!ent.isDirectory()) continue;
    if (activeSlugs.has(ent.name)) continue;
    const slugDir = path.join(distBlogDir, ent.name);
    const indexFile = path.join(slugDir, 'index.html');
    try {
      await fs.access(indexFile);
      await fs.rm(slugDir, { recursive: true, force: true });
    } catch {
      // Directory without prerendered index.html — likely a static asset path; keep it.
    }
  }
}