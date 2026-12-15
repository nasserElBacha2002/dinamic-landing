import { expect, test } from '@playwright/test';

for (const [width, height] of [[360, 640], [390, 844], [412, 915], [1440, 900]]) {
  test(`el banner deja accesibles los botones del hero en ${width}×${height}`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await page.route('https://www.googletagmanager.com/**', (route) => route.abort());
    await page.goto('/');
    const banner = page.getByRole('complementary', { name: 'Preferencias de cookies' });
    await expect(banner).toBeVisible();
    for (const href of ['#contacto', '#servicios']) {
      const button = page.locator(`#inicio a[href="${href}"]`);
      await expect(button).toBeInViewport({ ratio: 1 });
      const bounds = (await button.boundingBox())!;
      expect(bounds.y + bounds.height).toBeLessThanOrEqual((await banner.boundingBox())!.y);
      await button.click({ trial: true });
    }
    expect(await page.evaluate(() => scrollY)).toBe(0);
  });
}
