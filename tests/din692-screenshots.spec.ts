import { expect, test } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';

const OUT = '/opt/cursor/artifacts/din692-screenshots';

const shots: { name: string; width: number; height: number; panel?: boolean; bannerClosed?: boolean }[] = [
  { name: 'desktop-1440-banner-open', width: 1440, height: 900 },
  { name: 'desktop-1440-banner-closed', width: 1440, height: 900, bannerClosed: true },
  { name: 'desktop-1440-panel-open', width: 1440, height: 900, panel: true },
  { name: 'mobile-390-banner-open', width: 390, height: 844 },
  { name: 'mobile-390-banner-closed', width: 390, height: 844, bannerClosed: true },
  { name: 'mobile-390-panel-open', width: 390, height: 844, panel: true },
  { name: 'mobile-320-banner-open', width: 320, height: 640 },
  { name: 'mobile-320-panel-open', width: 320, height: 640, panel: true },
];

test.describe('DIN-692 screenshots', () => {
  test.beforeAll(() => {
    fs.mkdirSync(OUT, { recursive: true });
  });

  for (const shot of shots) {
    test(`capture ${shot.name}`, async ({ page }) => {
      await page.setViewportSize({ width: shot.width, height: shot.height });
      await page.route('https://www.googletagmanager.com/**', (route) => route.abort());
      if (shot.bannerClosed) {
        await page.addInitScript(() => {
          localStorage.setItem('ds_cookie_consent', JSON.stringify({ v: 1, choice: 'measurement' }));
        });
      } else {
        await page.addInitScript(() => localStorage.removeItem('ds_cookie_consent'));
      }
      await page.goto('/');
      await page.evaluate(() => document.fonts.ready.then(() => undefined));
      if (!shot.bannerClosed) {
        await expect(page.locator('aside.ds-cookie-consent')).toBeVisible({ timeout: 8000 });
      }
      if (shot.panel) {
        await page.getByRole('button', { name: 'Configuración de cookies' }).click();
        await expect(page.getByRole('dialog', { name: 'Configuración de cookies' })).toBeVisible();
      }
      await page.screenshot({ path: path.join(OUT, `${shot.name}.png`), fullPage: shot.panel ? false : true });
    });
  }
});