import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { expect, test } from '@playwright/test';

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), '..');
const blogProseCss = readFileSync(join(repoRoot, 'src/styles/blog-prose.css'), 'utf-8');

test.describe('Blog prose mobile layout', () => {
  test('markdown body images do not exceed content width at 390px', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.setContent(
      `<!doctype html><html><head><style>${blogProseCss}</style></head><body>
        <div class="ds-blog-prose" id="prose" style="max-width: 100%; padding: 16px; box-sizing: border-box;">
          <img src="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='800' height='400'/%3E" alt="wide diagram" width="800" height="400" />
        </div>
      </body></html>`,
      { waitUntil: 'domcontentloaded' },
    );

    const proseWidth = await page.locator('#prose').evaluate((el) => el.getBoundingClientRect().width);
    const imgWidth = await page.locator('#prose img').evaluate((el) => el.getBoundingClientRect().width);
    expect(imgWidth).toBeLessThanOrEqual(proseWidth + 1);
    expect(imgWidth).toBeLessThan(800);
  });
});