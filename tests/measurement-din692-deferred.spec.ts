import { expect, test } from '@playwright/test';

test.describe('DIN-692 medición diferida', () => {
  test('gtm.start en dataLayer al parsear; gtm.js tras interacción antes de abandonar', async ({ page }) => {
    let gtmJsRequests = 0;
    await page.route('https://www.googletagmanager.com/**', (route) => {
      if (route.request().url().includes('/gtm.js')) gtmJsRequests += 1;
      route.abort();
    });

    await page.goto('/', { waitUntil: 'commit' });
    await page.waitForLoadState('domcontentloaded');

    const gtmStartAtParse = await page.evaluate(() => {
      const layer = (window as unknown as { dataLayer?: unknown[] }).dataLayer ?? [];
      const start = layer.find(
        (e) => typeof e === 'object' && e !== null && (e as { event?: string }).event === 'gtm.js',
      );
      return Boolean(start);
    });
    expect(gtmStartAtParse).toBe(true);

    const readyState = await page.evaluate(() => document.readyState);
    if (readyState !== 'complete') {
      expect(gtmJsRequests).toBe(0);
    }

    await page.getByLabel('Preferencias de cookies').getByRole('button', { name: 'Aceptar cookies de medición' }).click();

    await expect.poll(() => gtmJsRequests).toBeGreaterThanOrEqual(1);
  });

  test('envío de contacto antes de load dispara gtm.js una vez', async ({ page }) => {
    let gtmJsLoads = 0;
    await page.route('https://www.googletagmanager.com/**', (route) => {
      if (route.request().url().includes('/gtm.js')) gtmJsLoads += 1;
      route.abort();
    });
    await page.route('**/api/contact', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ ok: true, leadRecorded: true, submissionId: '00000000-0000-4000-8000-000000000692' }),
      });
    });

    await page.goto('/#contacto', { waitUntil: 'domcontentloaded' });
    await page.evaluate(() => {
      window.addEventListener(
        'load',
        () => {
          (window as unknown as { __dsLoadFired?: boolean }).__dsLoadFired = true;
        },
        { once: true },
      );
    });
    const contact = page.locator('#contacto');
    await contact.getByLabel('Nombre').fill('Prueba QA');
    await contact.getByLabel('Empresa').fill('Empresa Test');
    await contact.getByLabel('Email').fill('qa-secret@example.com');
    await contact.getByLabel('Teléfono').fill('+54 11 0000 0000');
    await contact.getByLabel('Tipo de operación').click();
    await page.getByRole('option', { name: 'Retail / Tiendas' }).click();
    await contact.locator('button[type="submit"]').click();

    await expect.poll(() => gtmJsLoads).toBe(1);
    const loadFired = await page.evaluate(
      () => (window as unknown as { __dsLoadFired?: boolean }).__dsLoadFired ?? false,
    );
    expect(loadFired).toBe(false);
  });

  test('clic tel: del hero antes de load dispara gtm.js una vez', async ({ page }) => {
    let gtmJsLoads = 0;
    await page.route('https://www.googletagmanager.com/**', (route) => {
      if (route.request().url().includes('/gtm.js')) gtmJsLoads += 1;
      route.abort();
    });

    await page.goto('/', { waitUntil: 'domcontentloaded' });
    await page.locator('a[href^="tel:"]').first().click({ noWaitAfter: true });
    await expect.poll(() => gtmJsLoads).toBe(1);
    await page.waitForLoadState('load');
    expect(gtmJsLoads).toBe(1);
  });

  test('carga única: interacción + load no duplican scripts', async ({ page }) => {
    let gtmJsLoads = 0;
    await page.route('https://www.googletagmanager.com/gtm.js*', (route) => {
      gtmJsLoads += 1;
      route.abort();
    });

    await page.goto('/', { waitUntil: 'domcontentloaded' });
    await page.getByRole('button', { name: 'Configuración de cookies' }).click();
    const dialog = page.getByRole('dialog', { name: 'Configuración de cookies' });
    await dialog.getByRole('button', { name: 'Solo necesarias' }).click();
    await page.waitForLoadState('load');
    expect(gtmJsLoads).toBe(1);
  });
});
