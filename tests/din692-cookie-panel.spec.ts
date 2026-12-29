import { expect, test } from '@playwright/test';

const VIEWPORTS: [number, number, string][] = [
  [320, 568, '320x568'],
  [390, 844, '390x844'],
  [1440, 900, '1440x900'],
];

for (const [width, height, label] of VIEWPORTS) {
  test(`DIN-692: panel de cookies muestra acciones sin recorte en ${label}`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await page.route('https://www.googletagmanager.com/gtm.js*', (route) => route.abort());
    await page.goto('/', { waitUntil: 'load' });
    await page.evaluate(() => document.fonts.ready.then(() => undefined));

    const openPanel = page.locator('footer').getByRole('button', { name: 'Configuración de cookies' });
    await expect(openPanel).toBeVisible();
    await openPanel.click();
    const dialog = page.getByRole('dialog', { name: 'Configuración de cookies' });
    await expect(dialog).toBeVisible();

    const essential = dialog.getByRole('button', { name: 'Solo necesarias' });
    const accept = dialog.getByRole('button', { name: 'Aceptar cookies de medición' });

    for (const button of [essential, accept]) {
      await expect(button).toBeInViewport({ ratio: 1 });
    }
  });
}
