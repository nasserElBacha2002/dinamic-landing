import { expect, test } from '@playwright/test';

test.describe('Blog SSG', () => {
  test('empty blog index prerender includes branded empty state CTA', async ({ request, page }) => {
    const html = await (await request.get('/blog/')).text();
    expect(html).toContain('Blog');
    expect(html.toLowerCase()).toContain('evaluación de inventario');
    expect(html).toContain('href="/#contacto"');

    await page.goto('/blog/', { waitUntil: 'networkidle' });
    await expect(page.locator('h1')).toHaveText('Blog');
    await expect(page.getByRole('link', { name: /evaluación de inventario/i })).toBeVisible();
  });

  test('footer links to blog from home', async ({ page }) => {
    await page.goto('/', { waitUntil: 'domcontentloaded' });
    await expect(page.locator('footer a[href="/blog/"]')).toBeVisible();
  });
});