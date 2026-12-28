import assert from 'node:assert/strict';
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, it } from 'node:test';
import { toPublishedBundlePosts } from '../../src/content/blog/bundle.ts';
import { parseBlogCorpus } from '../../src/content/blog/parsePost.ts';
import {
  assertPublishedBlogImagesInDist,
  collectLocalBlogImagePaths,
  pruneUnpublishedBlogPostHtml,
} from './blogDist.ts';

const here = dirname(fileURLToPath(import.meta.url));
const repoRoot = join(here, '../..');
const fixtures = join(repoRoot, 'tests/fixtures/blog');

function setupIntegrationWorkspace(): {
  publicDir: string;
  distDir: string;
  cleanup: () => void;
} {
  const root = mkdtempSync(join(tmpdir(), 'ds-blog-int-'));
  const publicDir = join(root, 'public');
  const blogPublic = join(publicDir, 'blog');
  mkdirSync(blogPublic, { recursive: true });
  cpSync(join(fixtures, 'integration-hero.svg'), join(blogPublic, 'integration-hero.svg'));
  cpSync(join(fixtures, 'integration-inline.svg'), join(blogPublic, 'integration-inline.svg'));

  const distDir = join(root, 'dist');
  const distBlog = join(distDir, 'blog');
  mkdirSync(distBlog, { recursive: true });
  cpSync(join(blogPublic, 'integration-hero.svg'), join(distBlog, 'integration-hero.svg'));
  cpSync(join(blogPublic, 'integration-inline.svg'), join(distBlog, 'integration-inline.svg'));

  return { publicDir, distDir, cleanup: () => rmSync(root, { recursive: true, force: true }) };
}

describe('blog dist integration', () => {
  it('keeps public/blog assets, prunes unpublished HTML, validates images, excludes draft from bundle', async () => {
    const { publicDir, distDir, cleanup } = setupIntegrationWorkspace();
    try {
      const corpus = parseBlogCorpus(
        [
          { sourcePath: 'integration-published.md', raw: readFileSync(join(fixtures, 'integration-published.md'), 'utf-8') },
          { sourcePath: 'integration-draft.md', raw: readFileSync(join(fixtures, 'integration-draft.md'), 'utf-8') },
        ],
        { publicDir: join(publicDir) },
      );
      const published = toPublishedBundlePosts(corpus);
      assert.equal(published.length, 1);
      assert.equal(published[0]?.slug, 'pipeline-integration-local');

      const imagePaths = collectLocalBlogImagePaths(published[0]!);
      assert.deepEqual(new Set(imagePaths), new Set(['/blog/integration-hero.svg', '/blog/integration-inline.svg']));

      await assertPublishedBlogImagesInDist(distDir, published);

      const staleSlugDir = join(distDir, 'blog', 'slug-despublicado');
      mkdirSync(staleSlugDir, { recursive: true });
      writeFileSync(join(staleSlugDir, 'index.html'), '<html>stale</html>');

      await pruneUnpublishedBlogPostHtml(join(distDir, 'blog'), new Set(['pipeline-integration-local']));

      assert.ok(!existsSync(staleSlugDir));
      assert.ok(existsSync(join(distDir, 'blog', 'integration-hero.svg')));
      assert.ok(existsSync(join(distDir, 'blog', 'integration-inline.svg')));

      assert.ok(!JSON.stringify(published).includes('borrador-pipeline-local'));
    } finally {
      cleanup();
    }
  });

  it('second prune pass still preserves static assets', async () => {
    const { distDir, cleanup } = setupIntegrationWorkspace();
    try {
      const blogDir = join(distDir, 'blog');
      await pruneUnpublishedBlogPostHtml(blogDir, new Set(['pipeline-integration-local']));
      await pruneUnpublishedBlogPostHtml(blogDir, new Set([]));
      assert.ok(existsSync(join(blogDir, 'integration-inline.svg')));
    } finally {
      cleanup();
    }
  });
});