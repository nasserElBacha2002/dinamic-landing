import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, it } from 'node:test';
import { isValidLandingPagePath, sanitizeAttribution } from '../../../server/attribution.js';
import { toPublishedBundlePosts } from '@/content/blog/bundle';
import { isSafeMarkdownResourceUrl, markdownToSafeHtml } from '@/content/blog/markdown';
import {
  normalizePathname,
  resolveAnalyticsPagePath,
  resolveMeasurementPageTitle,
} from '@/content/blog/measurementRoutes';
import { assertPlainYamlFrontmatter, parseBlogCorpus, parseBlogMarkdownFile } from '@/content/blog/parsePost';
import { buildBlogIndexPageSeo, buildBlogPostPageSeo } from '@/content/blog/seo';
import { normalizeAndValidateHeroImage } from '@/content/blog/validation';
import { BLOG_INDEX_PATH } from '@/content/blog/constants';
import { absoluteUrl, defaultOgImage } from '@/seo/site';

const here = dirname(fileURLToPath(import.meta.url));
const repoRoot = join(here, '../../..');
const fixtures = join(repoRoot, 'tests/fixtures/blog');

function readFixture(name: string): string {
  return readFileSync(join(fixtures, name), 'utf-8');
}

function createTestPublicDir(): string {
  const root = mkdtempSync(join(tmpdir(), 'ds-blog-public-'));
  const blog = join(root, 'blog');
  mkdirSync(blog);
  cpSync(join(fixtures, 'hero-fixture.svg'), join(blog, 'hero-fixture.svg'));
  return root;
}

function parseOpts(publicDir: string) {
  return { publicDir };
}

describe('blog content model', () => {
  it('parses valid published frontmatter and sanitizes markdown', () => {
    const publicDir = createTestPublicDir();
    const post = parseBlogMarkdownFile(
      'tests/fixtures/blog/valid-published.md',
      readFixture('valid-published.md'),
      parseOpts(publicDir),
    );
    assert.equal(post.slug, 'inventario-fisico-basico');
    assert.equal(post.status, 'published');
    assert.match(post.bodyHtml, /<h2>Alcance<\/h2>/);
    assert.equal(post.loc, '/blog/inventario-fisico-basico/');
  });

  it('rejects duplicate slugs in a corpus (draft + published)', () => {
    const publicDir = createTestPublicDir();
    const dup = readFixture('valid-published.md').replace('inventario-fisico-basico', 'mismo-slug');
    const other = readFixture('second-published.md').replace('reconteos-en-depositos', 'mismo-slug');
    assert.throws(
      () =>
        parseBlogCorpus(
          [
            { sourcePath: 'a.md', raw: dup },
            { sourcePath: 'b.md', raw: other },
          ],
          parseOpts(publicDir),
        ),
      /duplicate slug/,
    );
  });

  it('rejects non-YAML frontmatter fences', () => {
    const raw = `---json\n{"slug":"x"}\n---\n\nbody`;
    assert.throws(() => assertPlainYamlFrontmatter(raw, 'bad.md'), /plain YAML/);
  });

  it('rejects unknown frontmatter keys', () => {
    const publicDir = createTestPublicDir();
    const raw = readFixture('valid-published.md').replace('status: published', 'status: published\nextraField: true');
    assert.throws(() => parseBlogMarkdownFile('bad.md', raw, parseOpts(publicDir)), /extraField|unrecognized/i);
  });

  it('rejects future publishedAt for published posts', () => {
    const publicDir = createTestPublicDir();
    const raw = readFixture('valid-published.md')
      .replace('publishedAt: 2026-01-10', 'publishedAt: 2099-01-01')
      .replace('updatedAt: 2026-01-12', 'updatedAt: 2099-01-01');
    assert.throws(() => parseBlogMarkdownFile('bad.md', raw, parseOpts(publicDir)), /future publishedAt/);
  });

  it('requires heroImageAlt when heroImage is set', () => {
    const publicDir = createTestPublicDir();
    const raw = readFixture('valid-published.md').replace('heroImageAlt: Logo de Dinamic Systems', '');
    assert.throws(() => parseBlogMarkdownFile('bad.md', raw, parseOpts(publicDir)), /heroImageAlt/);
  });

  it('rejects invalid heroImage paths and non-image blog files', () => {
    const publicDir = createTestPublicDir();
    const rawLogo = readFixture('valid-published.md').replace('/blog/hero-fixture.svg', '/logo.png');
    assert.throws(() => parseBlogMarkdownFile('bad.md', rawLogo, parseOpts(publicDir)), /heroImage/);

    writeFileSync(join(publicDir, 'blog', '.gitkeep'), '');
    assert.throws(
      () => normalizeAndValidateHeroImage('/blog/.gitkeep', publicDir),
      /image file|regular image/i,
    );
    assert.throws(
      () => normalizeAndValidateHeroImage('/blog/../logo.png', publicDir),
      /\.\.|backslashes/i,
    );
  });

  it('normalizes HTTPS heroImage URLs for Open Graph', () => {
    const publicDir = createTestPublicDir();
    const normalized = normalizeAndValidateHeroImage('HTTPS://CDN.example.com/path/og.png?x=1', publicDir);
    assert.equal(normalized, 'https://cdn.example.com/path/og.png?x=1');
    const raw = readFixture('valid-published.md').replace(
      'heroImage: /blog/hero-fixture.svg',
      'heroImage: HTTPS://cdn.example.com/og.webp',
    );
    const post = parseBlogMarkdownFile('https-hero.md', raw, parseOpts(publicDir));
    assert.equal(post.heroImage, 'https://cdn.example.com/og.webp');
    const seo = buildBlogPostPageSeo(toPublishedBundlePosts([post])[0]!);
    assert.equal(seo.ogImage, 'https://cdn.example.com/og.webp');
  });

  it('rejects protocol-relative and backslash markdown URLs', () => {
    assert.equal(isSafeMarkdownResourceUrl('//evil.example/a'), false);
    assert.equal(isSafeMarkdownResourceUrl('/img\\evil.png'), false);
    const html = markdownToSafeHtml('![x](//cdn.example/x.png)\n[lnk](//evil.example)');
    assert.ok(!html.includes('//cdn'));
    assert.ok(!html.includes('href="//'));
  });

  it('strips unsafe HTML from markdown and downgrades body H1', () => {
    const html = markdownToSafeHtml('# Título\nTexto <script>alert(1)</script> y [link](https://example.com)');
    assert.ok(!html.includes('<script'));
    assert.match(html, /<h2>Título<\/h2>/);
    assert.match(html, /rel="noopener noreferrer"/);
  });

  it('renders safe images and tables', () => {
    const html = markdownToSafeHtml(
      '![alt ok](https://cdn.example.com/x.png)\n\n| A | B |\n| --- | --- |\n| 1 | 2 |',
    );
    assert.match(html, /<img[^>]+alt="alt ok"/);
    assert.match(html, /ds-blog-prose-table-wrap/);
    assert.match(html, /<table>/);
    assert.match(html, /<td>1<\/td>/);
    assert.ok(!html.includes('javascript:'));
  });

  it('omits drafts from published bundle posts', () => {
    const publicDir = createTestPublicDir();
    const posts = parseBlogCorpus(
      [
        { sourcePath: 'valid-published.md', raw: readFixture('valid-published.md') },
        { sourcePath: 'second-published.md', raw: readFixture('second-published.md') },
        { sourcePath: 'draft-only.md', raw: readFixture('draft-only.md') },
      ],
      parseOpts(publicDir),
    );
    const published = toPublishedBundlePosts(posts);
    assert.equal(published.length, 2);
    assert.ok(!JSON.stringify(published).includes('borrador-editorial'));
    assert.ok(!JSON.stringify(published).includes('sourcePath'));
    assert.ok(!JSON.stringify(published).includes('"status"'));
  });

  it('sorts published posts newest first and builds SEO for index and posts', () => {
    const publicDir = createTestPublicDir();
    const posts = parseBlogCorpus(
      [
        { sourcePath: 'valid-published.md', raw: readFixture('valid-published.md') },
        { sourcePath: 'second-published.md', raw: readFixture('second-published.md') },
        { sourcePath: 'draft-only.md', raw: readFixture('draft-only.md') },
      ],
      parseOpts(publicDir),
    );
    const published = toPublishedBundlePosts(posts);
    assert.equal(published[0]?.slug, 'reconteos-en-depositos');

    const indexSeo = buildBlogIndexPageSeo(published);
    assert.equal(indexSeo.canonicalPath, '/blog/');
    const postSeo = buildBlogPostPageSeo(published[1]!);
    assert.equal(postSeo.ogImage, absoluteUrl('/blog/hero-fixture.svg'));
  });

  it('uses brand OG image when hero is omitted', () => {
    const publicDir = createTestPublicDir();
    const raw = readFixture('second-published.md');
    const post = parseBlogMarkdownFile('second-published.md', raw, parseOpts(publicDir));
    const seo = buildBlogPostPageSeo(toPublishedBundlePosts([post])[0]!);
    assert.equal(seo.ogImage, defaultOgImage);
  });

  it('resolves blog index analytics paths and titles (not 404 copy)', () => {
    const indexSeo = buildBlogIndexPageSeo([]);
    assert.equal(normalizePathname('/blog/'), BLOG_INDEX_PATH);
    assert.equal(resolveAnalyticsPagePath('/blog/'), '/blog');
    assert.equal(resolveMeasurementPageTitle('/blog/'), indexSeo.title);
    assert.notEqual(resolveMeasurementPageTitle('/blog/'), 'Página no encontrada | Dinamic Systems');
    assert.equal(resolveAnalyticsPagePath('/blog/no-existe-en-bundle'), '/404.html');
  });
});

describe('attribution landing_page paths', () => {
  it('accepts blog slugs that start with a digit', () => {
    assert.ok(isValidLandingPagePath('/blog/5-errores'));
    assert.ok(isValidLandingPagePath('/blog/5-errores/'));
    const attr = sanitizeAttribution({
      utm_source: 'newsletter',
      landing_page: '/blog/5-errores?utm_source=newsletter',
    });
    assert.equal(attr?.landing_page, '/blog/5-errores?utm_source=newsletter');
  });
});

describe('generate-blog-bundle', () => {
  it('fails when the posts directory cannot be read', () => {
    const result = spawnSync('npx', ['tsx', 'scripts/generate-blog-bundle.ts'], {
      cwd: repoRoot,
      env: { ...process.env, BLOG_POSTS_DIR: join(repoRoot, 'path-does-not-exist-blog-posts') },
      encoding: 'utf-8',
    });
    assert.notEqual(result.status, 0);
    assert.match(result.stderr ?? result.stdout, /cannot read posts directory/i);
  });
});

describe('blog dist leakage guard', () => {
  it('generated bundle and dist exclude draft markers and test-only blog assets', () => {
    const generated = readFileSync(join(here, 'posts.generated.ts'), 'utf-8');
    assert.ok(!generated.includes('borrador-editorial'));
    assert.ok(!generated.includes('sourcePath'));
    assert.ok(!generated.includes('"draft"'));

    const distBlog = join(repoRoot, 'dist/blog');
    if (existsSync(distBlog)) {
      assert.ok(!existsSync(join(distBlog, 'hero-fixture.svg')));
      assert.ok(!existsSync(join(distBlog, '.gitkeep')));
    }

    const distAssets = join(repoRoot, 'dist/assets');
    if (!existsSync(distAssets)) return;
    const drafts = ['borrador-editorial', 'Borrador interno', '"status":"draft"'];
    for (const file of readdirSync(distAssets).filter((f) => f.endsWith('.js'))) {
      const text = readFileSync(join(distAssets, file), 'utf-8');
      for (const needle of drafts) {
        assert.ok(!text.includes(needle), `${file} must not contain ${needle}`);
      }
    }
  });
});