import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, it } from 'node:test';
import { toPublishedBundlePosts } from '@/content/blog/bundle';
import { markdownToSafeHtml } from '@/content/blog/markdown';
import {
  normalizePathname,
  resolveAnalyticsPagePath,
  resolveMeasurementPageTitle,
} from '@/content/blog/measurementRoutes';
import { assertPlainYamlFrontmatter, parseBlogCorpus, parseBlogMarkdownFile } from '@/content/blog/parsePost';
import { buildBlogIndexPageSeo, buildBlogPostPageSeo } from '@/content/blog/seo';
import { absoluteUrl, defaultOgImage } from '@/seo/site';
import { BLOG_INDEX_PATH } from '@/content/blog/constants';

const here = dirname(fileURLToPath(import.meta.url));
const repoRoot = join(here, '../../..');
const fixtures = join(repoRoot, 'tests/fixtures/blog');
const publicDir = join(repoRoot, 'public');

function readFixture(name: string): string {
  return readFileSync(join(fixtures, name), 'utf-8');
}

const parseOpts = { publicDir };

describe('blog content model', () => {
  it('parses valid published frontmatter and sanitizes markdown', () => {
    const post = parseBlogMarkdownFile(
      'tests/fixtures/blog/valid-published.md',
      readFixture('valid-published.md'),
      parseOpts,
    );
    assert.equal(post.slug, 'inventario-fisico-basico');
    assert.equal(post.status, 'published');
    assert.match(post.bodyHtml, /<h2>Alcance<\/h2>/);
    assert.equal(post.loc, '/blog/inventario-fisico-basico/');
  });

  it('rejects duplicate slugs in a corpus (draft + published)', () => {
    const dup = readFixture('valid-published.md').replace('inventario-fisico-basico', 'mismo-slug');
    const other = readFixture('second-published.md').replace('reconteos-en-depositos', 'mismo-slug');
    assert.throws(
      () =>
        parseBlogCorpus(
          [
            { sourcePath: 'a.md', raw: dup },
            { sourcePath: 'b.md', raw: other },
          ],
          parseOpts,
        ),
      /duplicate slug/,
    );
  });

  it('rejects non-YAML frontmatter fences', () => {
    const raw = `---json\n{"slug":"x"}\n---\n\nbody`;
    assert.throws(() => assertPlainYamlFrontmatter(raw, 'bad.md'), /plain YAML/);
  });

  it('rejects unknown frontmatter keys', () => {
    const raw = readFixture('valid-published.md').replace('status: published', 'status: published\nextraField: true');
    assert.throws(() => parseBlogMarkdownFile('bad.md', raw, parseOpts), /extraField|unrecognized/i);
  });

  it('rejects future publishedAt for published posts', () => {
    const raw = readFixture('valid-published.md')
      .replace('publishedAt: 2026-01-10', 'publishedAt: 2099-01-01')
      .replace('updatedAt: 2026-01-12', 'updatedAt: 2099-01-01');
    assert.throws(() => parseBlogMarkdownFile('bad.md', raw, parseOpts), /future publishedAt/);
  });

  it('requires heroImageAlt when heroImage is set', () => {
    const raw = readFixture('valid-published.md').replace('heroImageAlt: Logo de Dinamic Systems', '');
    assert.throws(() => parseBlogMarkdownFile('bad.md', raw, parseOpts), /heroImageAlt/);
  });

  it('rejects invalid heroImage paths', () => {
    const raw = readFixture('valid-published.md').replace('/blog/hero-fixture.svg', '/logo.png');
    assert.throws(() => parseBlogMarkdownFile('bad.md', raw, parseOpts), /heroImage/);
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
    assert.match(html, /<table>/);
    assert.match(html, /<td>1<\/td>/);
    assert.ok(!html.includes('javascript:'));
  });

  it('omits drafts from published bundle posts', () => {
    const posts = parseBlogCorpus(
      [
        { sourcePath: 'valid-published.md', raw: readFixture('valid-published.md') },
        { sourcePath: 'second-published.md', raw: readFixture('second-published.md') },
        { sourcePath: 'draft-only.md', raw: readFixture('draft-only.md') },
      ],
      parseOpts,
    );
    const published = toPublishedBundlePosts(posts);
    assert.equal(published.length, 2);
    assert.ok(!JSON.stringify(published).includes('borrador-editorial'));
    assert.ok(!JSON.stringify(published).includes('sourcePath'));
    assert.ok(!JSON.stringify(published).includes('"status"'));
  });

  it('sorts published posts newest first and builds SEO for index and posts', () => {
    const posts = parseBlogCorpus(
      [
        { sourcePath: 'valid-published.md', raw: readFixture('valid-published.md') },
        { sourcePath: 'second-published.md', raw: readFixture('second-published.md') },
        { sourcePath: 'draft-only.md', raw: readFixture('draft-only.md') },
      ],
      parseOpts,
    );
    const published = toPublishedBundlePosts(posts);
    assert.equal(published[0]?.slug, 'reconteos-en-depositos');

    const indexSeo = buildBlogIndexPageSeo(published);
    assert.equal(indexSeo.canonicalPath, '/blog/');
    assert.equal(indexSeo.twitterCard, 'summary_large_image');
    const graph = indexSeo.jsonLd as { '@graph': unknown[] };
    const collectTypes = (node: unknown, out: Set<string>): void => {
      if (!node || typeof node !== 'object') return;
      if (Array.isArray(node)) {
        node.forEach((n) => collectTypes(n, out));
        return;
      }
      const obj = node as Record<string, unknown>;
      if (typeof obj['@type'] === 'string') out.add(obj['@type']);
      Object.values(obj).forEach((v) => collectTypes(v, out));
    };
    const types = new Set<string>();
    collectTypes(graph, types);
    assert.ok(types.has('CollectionPage'));
    assert.ok(types.has('ItemList'));

    const postSeo = buildBlogPostPageSeo(published[1]!);
    assert.equal(postSeo.ogType, 'article');
    assert.equal(postSeo.ogImage, absoluteUrl('/blog/hero-fixture.svg'));
    const postGraph = postSeo.jsonLd as { '@graph': Array<{ '@type': string }> };
    assert.ok(postGraph['@graph'].some((n) => n['@type'] === 'BlogPosting'));
  });

  it('uses brand OG image when hero is omitted', () => {
    const raw = readFixture('second-published.md');
    const post = parseBlogMarkdownFile('second-published.md', raw, parseOpts);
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
  it('generated bundle and dist assets exclude draft markers when dist exists', () => {
    const generated = readFileSync(join(here, 'posts.generated.ts'), 'utf-8');
    assert.ok(!generated.includes('borrador-editorial'));
    assert.ok(!generated.includes('sourcePath'));
    assert.ok(!generated.includes('"draft"'));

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