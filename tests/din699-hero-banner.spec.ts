import { expect, test } from '@playwright/test';
import { CONTACT_PHONE, CONTACT_TEL, CONTACT_WHATSAPP } from '../src/lib/contactLinks';

for (const [width, height] of [[360, 640], [390, 844], [412, 915], [1440, 900]]) {
  test(`DIN-699: los cuatro enlaces del hero quedan por encima del banner en ${width}×${height}`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await page.route('https://www.googletagmanager.com/**', (route) => route.abort());
    await page.goto('/');
    await page.evaluate(() => document.fonts.ready.then(() => undefined));

    const banner = page.getByRole('complementary', { name: 'Preferencias de cookies' });
    const hero = page.locator('#inicio');
    const phone = hero.getByRole('link', { name: CONTACT_PHONE, exact: true });
    const whatsapp = hero.getByRole('link', { name: 'Consultá por WhatsApp', exact: true });
    await expect(phone).toHaveAttribute('href', CONTACT_TEL);
    await expect(whatsapp).toHaveAttribute('href', CONTACT_WHATSAPP);
    await expect(whatsapp).toHaveAttribute('target', '_blank');
    await expect(whatsapp).toHaveAttribute('rel', 'noopener noreferrer');
    await expect(banner).toBeVisible();

    const links = [
      hero.getByRole('link', { name: 'Solicitá una evaluación', exact: true }),
      whatsapp,
      phone,
      hero.getByRole('link', { name: 'Conocer nuestros servicios', exact: true }),
    ];
    expect(await page.evaluate(() => scrollY)).toBe(0);
    for (const link of links) {
      await expect(link).toBeInViewport({ ratio: 1 });
      const bounds = (await link.boundingBox())!;
      const bannerTop = (await banner.boundingBox())!.y;
      expect(bounds.y + bounds.height).toBeLessThanOrEqual(bannerTop);
      await link.click({ trial: true });
      expect(await page.evaluate(() => scrollY)).toBe(0);
    }
  });
}
