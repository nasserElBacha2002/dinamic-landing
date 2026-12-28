import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, it } from 'node:test';
import { parseBlogCorpus, parseBlogMarkdownFile } from '@/content/blog/parsePost';
import { buildBlogIndexPageSeo, buildBlogPostPageSeo } from '@/content/blog/seo';
import { markdownToSafeHtml } from '@/content/blog/markdown';
import { absoluteUrl, defaultOgImage } from '@/seo/site';

const here = dirname(fileURLToPath(import.meta.url));
const fixtures = join(here, '../../../tests/fixtures/blog');

function readFixture(name: string): string {
  return readFileSync(join(fixtures, name), 'utf-8');
}

describe('blog content model', () => {
  it('parses valid published frontmatter and sanitizes markdown', () => {
    const post = parseBlogMarkdownFile('tests/fixtures/blog/valid-published.md', readFixture('valid-published.md'));
    assert.equal(post.slug, 'inventario-fisico-basico');
    assert.equal(post.status, 'published');
    assert.match(post.bodyHtml, /<h2>Alcance<\/h2>/);
    assert.equal(post.loc, '/blog/inventario-fisico-basico/');
  });

  it('rejects duplicate slugs in a corpus', () => {
    const dup = readFixture('valid-published.md').replace('inventario-fisico-basico', 'mismo-slug');
    const other = readFixture('second-published.md').replace('reconteos-en-depositos', 'mismo-slug');
    assert.throws(
      () =>
        parseBlogCorpus([
          { sourcePath: 'a.md', raw: dup },
          { sourcePath: 'b.md', raw: other },
        ]),
      /duplicate slug/,
    );
  });

  it('requires heroImageAlt when heroImage is set', () => {
    const raw = readFixture('valid-published.md').replace('heroImageAlt: Logo de Dinamic Systems', '');
    assert.throws(() => parseBlogMarkdownFile('bad.md', raw), /heroImageAlt/);
  });

  it('strips unsafe HTML from markdown', () => {
    const html = markdownToSafeHtml('Texto <script>alert(1)</script> y [link](https://example.com)');
    assert.ok(!html.includes('<script'));
    assert.match(html, /rel="noopener noreferrer"/);
  });

  it('sorts published posts newest first and builds SEO for index and posts', () => {
    const posts = parseBlogCorpus([
      { sourcePath: 'valid-published.md', raw: readFixture('valid-published.md') },
      { sourcePath: 'second-published.md', raw: readFixture('second-published.md') },
      { sourcePath: 'draft-only.md', raw: readFixture('draft-only.md') },
    ]);
    const published = posts.filter((p) => p.status === 'published');
    assert.equal(published.length, 2);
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
    assert.equal(postSeo.ogImage, absoluteUrl('/logo.png'));
    const postGraph = postSeo.jsonLd as { '@graph': Array<{ '@type': string }> };
    assert.ok(postGraph['@graph'].some((n) => n['@type'] === 'BlogPosting'));
  });

  it('uses brand OG image when hero is omitted', () => {
    const raw = readFixture('second-published.md');
    const post = parseBlogMarkdownFile('second-published.md', raw);
    const seo = buildBlogPostPageSeo(post);
    assert.equal(seo.ogImage, defaultOgImage);
  });
});