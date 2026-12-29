import { expect, test } from '@playwright/test';

const VIEWPORTS: [number, number, string][] = [
  [320, 568, '320x568'],
  [390, 844, '390x844'],
  [1440, 900, '1440x900'],
];

for (const [width, height, label] of VIEWPORTS) {
  test(`DIN-692: panel de cookies muestra acciones sin recorte en ${label}`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await page.route('https://www.googletagmanager.com/**', (route) => route.abort());
    await page.goto('/');
    await page.evaluate(() => document.fonts.ready.then(() => undefined));

    await page.getByRole('button', { name: 'Configuración de cookies' }).click();
    const dialog = page.getByRole('dialog', { name: 'Configuración de cookies' });
    await expect(dialog).toBeVisible();

    const essential = dialog.getByRole('button', { name: 'Solo necesarias' });
    const accept = dialog.getByRole('button', { name: 'Aceptar cookies de medición' });

    for (const button of [essential, accept]) {
      await expect(button).toBeVisible();
      const visible = await button.evaluate((el) => {
        const rect = el.getBoundingClientRect();
        const vh = window.innerHeight;
        const vw = window.innerWidth;
        return (
          rect.top >= 0 &&
          rect.left >= 0 &&
          rect.bottom <= vh &&
          rect.right <= vw &&
          rect.width > 0 &&
          rect.height > 0
        );
      });
      expect(visible, `botón "${await button.innerText()}" fuera de viewport en ${label}`).toBe(true);
    }
  });
}