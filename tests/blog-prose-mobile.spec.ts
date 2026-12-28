import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { expect, test } from '@playwright/test';
import { parseBlogMarkdownFile } from '../src/content/blog/parsePost';

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), '..');
const fixtures = join(repoRoot, 'tests/fixtures/blog');
const blogProseCss = readFileSync(join(repoRoot, 'src/styles/blog-prose.css'), 'utf-8');

function buildPipelineProseHtml(): string {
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
    return post.bodyHtml;
  } finally {
    rmSync(publicRoot, { recursive: true, force: true });
  }
}

const pipelineBodyHtml = buildPipelineProseHtml();

test.describe('Blog prose mobile layout', () => {
  test('pipeline markdown body: image and table fit 390px content width', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.setContent(
      `<!doctype html><html><head><style>${blogProseCss}</style></head><body>
        <div class="ds-blog-prose" id="prose" style="max-width: 100%; padding: 16px; box-sizing: border-box;">
          ${pipelineBodyHtml}
        </div>
      </body></html>`,
      { waitUntil: 'domcontentloaded' },
    );

    const proseWidth = await page.locator('#prose').evaluate((el) => el.getBoundingClientRect().width);
    const imgWidth = await page.locator('#prose img').evaluate((el) => el.getBoundingClientRect().width);
    expect(imgWidth).toBeLessThanOrEqual(proseWidth + 1);
    expect(imgWidth).toBeLessThan(800);

    const tableWrapWidth = await page.locator('#prose .ds-blog-prose-table-wrap').evaluate((el) => el.getBoundingClientRect().width);
    expect(tableWrapWidth).toBeLessThanOrEqual(proseWidth + 1);
    await expect(page.locator('#prose table')).toBeVisible();
  });
});