/**
 * Prints integration blog body HTML (stdout) for Playwright prose layout tests.
 * Kept out of Playwright spec imports to avoid CJS/ESM loader issues with sanitize-html.
 */
import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseBlogMarkdownFile } from '../src/content/blog/parsePost.ts';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const fixtures = join(root, 'tests/fixtures/blog');

const publicRoot = mkdtempSync(join(tmpdir(), 'ds-blog-prose-public-'));
const blogPublic = join(publicRoot, 'blog');
mkdirSync(blogPublic, { recursive: true });
cpSync(join(fixtures, 'integration-hero.svg'), join(blogPublic, 'integration-hero.svg'));
cpSync(join(fixtures, 'integration-inline.svg'), join(blogPublic, 'integration-inline.svg'));

try {
  const post = parseBlogMarkdownFile(
    'integration-published.md',
    readFileSync(join(fixtures, 'integration-published.md'), 'utf-8'),
    { publicDir: publicRoot },
  );
  process.stdout.write(post.bodyHtml);
} finally {
  rmSync(publicRoot, { recursive: true, force: true });
}