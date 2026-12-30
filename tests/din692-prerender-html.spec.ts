import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { expect, test, type Page } from '@playwright/test';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const indexHtml = path.join(root, 'dist', 'index.html');

function readHomeHtml(): string {
  if (!fs.existsSync(indexHtml)) {
    throw new Error('dist/index.html missing — run npm run build:validated first');
  }
  return fs.readFileSync(indexHtml, 'utf-8');
}

function stylesheetHrefs(html: string): string[] {
  const hrefs: string[] = [];
  const patterns = [
    /<link[^>]+rel=["']stylesheet["'][^>]+href=["']([^"']+)["']/gi,
    /<link[^>]+href=["']([^"']+)["'][^>]+rel=["']stylesheet["']/gi,
  ];
  for (const pattern of patterns) {
    let match = pattern.exec(html);
    while (match) {
      hrefs.push(match[1]);
      match = pattern.exec(html);
    }
  }
  return hrefs;
}

async function waitForHomeHydrated(page: Page): Promise<void> {
  await page.waitForLoadState('load');
  await page.waitForFunction(() => {
    const btn = document.querySelector('footer button');
    if (!btn) return false;
    return Object.keys(btn).some((key) => key.startsWith('__reactFiber') || key.startsWith('__reactProps'));
  });
  await page.evaluate(
    () =>
      new Promise<void>((resolve) => {
        requestAnimationFrame(() => {
          requestAnimationFrame(() => resolve());
        });
      }),
  );
}

const INIT_ESSENTIAL_CONSENT = `
  (() => {
    const consent = ${JSON.stringify({ v: 1, choice: 'essential' })};
    if (!localStorage.getItem('ds_cookie_consent')) {
      localStorage.setItem('ds_cookie_consent', consent);
    }
  })();
`;

async function navigateToHomeFromInterior(page: Page): Promise<void> {
  const headerHome = page.locator('header').getByRole('link', { name: 'Inicio' });
  if (await headerHome.count()) {
    await headerHome.first().click();
    return;
  }
  const menuButton = page.getByRole('button', { name: 'Abrir menú' });
  if (await menuButton.isVisible()) {
    await menuButton.click();
    const drawer = page.getByRole('dialog', { name: 'Menú' });
    await drawer.getByRole('link', { name: 'Inicio' }).click();
    return;
  }
  await page.getByRole('navigation', { name: /miga de pan/i }).getByRole('link', { name: 'Inicio' }).click();
}

async function startClsObserver(page: Page): Promise<void> {
  await page.addInitScript(() => {
    (window as unknown as { __dsCls?: number }).__dsCls = 0;
    const observer = new PerformanceObserver((list) => {
      for (const entry of list.getEntries()) {
        const shift = entry as PerformanceEntry & { value?: number; hadRecentInput?: boolean };
        if (!shift.hadRecentInput && typeof shift.value === 'number') {
          const current = (window as unknown as { __dsCls?: number }).__dsCls ?? 0;
          (window as unknown as { __dsCls?: number }).__dsCls = current + shift.value;
        }
      }
    });
    observer.observe({ type: 'layout-shift', buffered: true });
  });
}

async function readCls(page: Page): Promise<number> {
  return page.evaluate(() => (window as unknown as { __dsCls?: number }).__dsCls ?? 0);
}

async function assertMethodologyCardShadow(page: Page): Promise<void> {
  const shadows = await page.locator('#metodologia .mantine-Paper-root').evaluateAll((cards) =>
    cards.map((card) => getComputedStyle(card).boxShadow),
  );
  expect(shadows.length).toBe(5);
  const unique = new Set(shadows);
  expect(unique.size).toBe(1);
  const shadow = shadows[0] ?? '';
  expect(shadow).not.toBe('none');
  expect(shadow).not.toContain('0.045');
}

async function assertHydrationAndCls(page: Page, viewport: { width: number; height: number }) {
  await page.setViewportSize(viewport);
  const pageErrors: string[] = [];
  const consoleErrors: string[] = [];
  page.on('pageerror', (err) => pageErrors.push(err.message));
  page.on('console', (msg) => {
    if (msg.type() === 'error') consoleErrors.push(msg.text());
  });

  await startClsObserver(page);
  await page.route('https://www.googletagmanager.com/**', (route) => route.abort());
  await page.goto('/');
  await waitForHomeHydrated(page);

  const hrefs = stylesheetHrefs(await page.content());
  const belowFoldCss = hrefs.filter((href) => /homeBelowFold|BelowFold/i.test(href));
  expect(belowFoldCss.length).toBeGreaterThanOrEqual(1);

  await expect(page.locator('#contacto')).toBeVisible();
  await expect(page.locator('#servicios')).toBeVisible();
  await assertMethodologyCardShadow(page);

  const hydrationNoise = [...pageErrors, ...consoleErrors].filter((text) =>
    /hydrat|minified react error #418|minified react error #423|did not match/i.test(text),
  );
  expect(hydrationNoise, `hydration issues: ${hydrationNoise.join('\n')}`).toEqual([]);

  const cls = await readCls(page);
  expect(cls).toBeLessThan(0.02);
}

async function assertSpaHomeNavigationCls(
  page: Page,
  viewport: { width: number; height: number },
  options?: { delayBelowFoldMs?: number },
): Promise<void> {
  await page.setViewportSize(viewport);
  const pageErrors: string[] = [];
  page.on('pageerror', (err) => pageErrors.push(err.message));

  await startClsObserver(page);
  await page.addInitScript(INIT_ESSENTIAL_CONSENT);
  await page.route('https://www.googletagmanager.com/**', (route) => route.abort());

  if (options?.delayBelowFoldMs) {
    await page.route('**/assets/homeBelowFold-*.js', async (route) => {
      await new Promise((resolve) => setTimeout(resolve, options.delayBelowFoldMs));
      await route.continue();
    });
  }

  await page.goto('/servicios/', { waitUntil: 'domcontentloaded' });
  await waitForHomeHydrated(page);

  const clsBefore = await readCls(page);
  await navigateToHomeFromInterior(page);
  await expect(page).toHaveURL(/\/$/);
  await expect(page.locator('#metodologia')).toBeVisible({ timeout: 20_000 });
  await assertMethodologyCardShadow(page);

  const hydrationNoise = pageErrors.filter((text) => /418|423|hydrat/i.test(text));
  expect(hydrationNoise).toEqual([]);

  const clsAfter = await readCls(page);
  expect(clsAfter - clsBefore).toBeLessThan(0.02);
}

test.describe('DIN-692 prerender estático (sin JS)', () => {
  test('dist/index.html sin marcadores de streaming ni reubicación', () => {
    const html = readHomeHtml();
    expect(html).not.toMatch(/\$RC\(/);
    expect(html).not.toMatch(/hidden id="S:/);
    expect(html).not.toMatch(/<div hidden/);
  });

  test('secciones below-the-fold visibles en HTML inicial (sin ejecutar JS)', async ({ browser }) => {
    const html = readHomeHtml();
    expect(html).toMatch(/id="servicios"/);
    expect(html).toMatch(/id="metodologia"/);

    const context = await browser.newContext({ javaScriptEnabled: false });
    const page = await context.newPage();
    await page.goto('/');
    await expect(page.locator('#servicios')).toBeVisible();
    await expect(page.locator('#metodologia')).toBeVisible();
    await expect(page.locator('#contacto')).toBeVisible();

    const hero = page.locator('#inicio');
    const servicios = page.locator('#servicios');
    const contacto = page.locator('#contacto');
    const heroBox = await hero.boundingBox();
    const serviciosBox = await servicios.boundingBox();
    const contactoBox = await contacto.boundingBox();
    expect(heroBox && serviciosBox && contactoBox).toBeTruthy();
    if (heroBox && serviciosBox && contactoBox) {
      expect(serviciosBox.y).toBeGreaterThan(heroBox.y);
      expect(contactoBox.y).toBeGreaterThan(serviciosBox.y);
    }
    await context.close();
  });

  test('head: sin duplicar enlace a index-*.css al inyectar CSS del chunk', () => {
    const html = readHomeHtml();
    const hrefs = stylesheetHrefs(html);
    expect(hrefs.length).toBeGreaterThan(0);
    const indexCss = hrefs.filter((href) => /\/assets\/index-[^/]+\.css$/.test(href));
    expect(indexCss.length).toBeLessThanOrEqual(1);
    const unique = new Set(hrefs);
    expect(unique.size).toBe(hrefs.length);
    const belowFoldCss = hrefs.filter((href) => href.includes('homeBelowFold') || href.includes('BelowFold'));
    expect(belowFoldCss.length).toBe(1);
  });

  test('home: hidratación sin error y CLS bajo (móvil 390×844)', async ({ page }) => {
    await assertHydrationAndCls(page, { width: 390, height: 844 });
  });

  test('home: hidratación sin error y CLS bajo (desktop 1440×900)', async ({ page }) => {
    await assertHydrationAndCls(page, { width: 1440, height: 900 });
  });

  test('home: sombra de tarjetas #metodologia tras SPA (390×844)', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.addInitScript(INIT_ESSENTIAL_CONSENT);
    await page.route('https://www.googletagmanager.com/**', (route) => route.abort());
    await page.goto('/servicios/', { waitUntil: 'load' });
    await waitForHomeHydrated(page);
    await navigateToHomeFromInterior(page);
    await expect(page.locator('#metodologia')).toBeVisible({ timeout: 20_000 });
    await assertMethodologyCardShadow(page);
  });

  test('SPA móvil: CLS bajo al volver a home (390×844)', async ({ page }) => {
    await assertSpaHomeNavigationCls(page, { width: 390, height: 844 });
  });

  test('SPA desktop: CLS bajo al volver a home (1440×900)', async ({ page }) => {
    await assertSpaHomeNavigationCls(page, { width: 1440, height: 900 });
  });

  test('SPA: chunk below-fold retrasado no desplaza #contacto en la home', async ({ page }) => {
    await assertSpaHomeNavigationCls(page, { width: 390, height: 844 }, { delayBelowFoldMs: 1_200 });
  });

  test('home: navegación SPA desde interior mantiene secciones sin error #418', async ({ page }) => {
    const pageErrors: string[] = [];
    page.on('pageerror', (err) => pageErrors.push(err.message));
    await page.route('https://www.googletagmanager.com/**', (route) => route.abort());
    await page.goto('/servicios/', { waitUntil: 'domcontentloaded' });
    await page.locator('header').getByRole('link', { name: 'Inicio' }).click();
    await expect(page).toHaveURL(/\/$/);
    await expect(page.locator('#servicios')).toBeVisible({ timeout: 15_000 });
    const hydrationNoise = pageErrors.filter((text) => /418|423|hydrat/i.test(text));
    expect(hydrationNoise).toEqual([]);
  });

  test('carga directa: chunk bloqueado conserva HTML, banner y bloquea GET del formulario', async ({ page }) => {
    await page.addInitScript(() => {
      sessionStorage.setItem('ds_home_below_fold_reload_v1', '1');
    });
    await page.route('**/assets/homeBelowFold-*.js', (route) => route.abort());
    await page.route('https://www.googletagmanager.com/**', (route) => route.abort());

    const consoleErrors: string[] = [];
    page.on('console', (msg) => {
      if (msg.type() === 'error') consoleErrors.push(msg.text());
    });

    await page.goto('/', { waitUntil: 'load' });
    await expect(page.locator('#metodologia')).toBeVisible();
    await expect(page.locator('#contacto')).toBeVisible();
    expect(consoleErrors.some((line) => line.includes('preloadHomeBelowFold failed'))).toBe(true);

    const banner = page.locator('aside.ds-cookie-consent');
    await expect(banner).toBeVisible({ timeout: 15_000 });
    await banner.getByRole('button', { name: 'Solo necesarias' }).click();
    await expect(banner).toBeHidden();

    await page.locator('#contacto input[autocomplete="name"]').fill('Pre-Nombre');
    await page.locator('#contacto input[autocomplete="email"]').fill('leak-prehydrate@example.com');
    await page.locator('#contacto form').evaluate((form) => {
      (form as HTMLFormElement).requestSubmit();
    });
    await expect(page).not.toHaveURL(/leak-prehydrate@example/i);
    await expect(page.locator('#contacto [aria-live="polite"]')).toContainText('No pudimos cargar el formulario');

    const hasRootReact = await page.evaluate(() => {
      const btn = document.querySelector('footer button');
      if (!btn) return false;
      return Object.keys(btn).some((key) => key.startsWith('__reactFiber'));
    });
    expect(hasRootReact).toBe(false);
    await expect(page.locator('#ds-consent-recovery-root')).toBeAttached();
  });

  test('home: conserva valores del formulario escritos antes de hidratar', async ({ page }) => {
    await page.route('https://www.googletagmanager.com/**', (route) => route.abort());
    await page.goto('/', { waitUntil: 'commit' });
    const nameInput = page.locator('#contacto input[autocomplete="name"]');
    await expect(nameInput).toBeVisible();
    await nameInput.fill('Nombre Pre-Hidratación');
    await waitForHomeHydrated(page);
    await expect(nameInput).toHaveValue('Nombre Pre-Hidratación');
  });

  test('SPA: si falla el chunk navega con carga completa a la home', async ({ page }) => {
    await page.addInitScript(() => {
      sessionStorage.setItem('ds_home_below_fold_reload_v1', '1');
    });
    await page.route('**/assets/homeBelowFold-*.js', (route) => route.abort());
    await page.route('https://www.googletagmanager.com/**', (route) => route.abort());
    await page.goto('/servicios/', { waitUntil: 'load' });
    await waitForHomeHydrated(page);
    await navigateToHomeFromInterior(page);
    await expect(page).toHaveURL(/\/$/);
    await expect(page.locator('#metodologia')).toBeVisible({ timeout: 20_000 });
  });
});
