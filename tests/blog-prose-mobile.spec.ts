import { execSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { expect, test } from '@playwright/test';

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), '..');
const blogProseCss = readFileSync(join(repoRoot, 'src/styles/blog-prose.css'), 'utf-8');

function buildPipelineProseHtml(): string {
  return execSync('npx tsx scripts/render-blog-prose-fixture.ts', {
    cwd: repoRoot,
    encoding: 'utf-8',
    stdio: ['ignore', 'pipe', 'pipe'],
  }).trim();
}

test.describe('Blog prose mobile layout', () => {
  test('pipeline markdown body: image and table fit 390px content width', async ({ page }) => {
    const pipelineBodyHtml = buildPipelineProseHtml();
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