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

async function assertHydrationAndCls(page: Page, viewport: { width: number; height: number }) {
  await page.setViewportSize(viewport);
  const pageErrors: string[] = [];
  const consoleErrors: string[] = [];
  page.on('pageerror', (err) => pageErrors.push(err.message));
  page.on('console', (msg) => {
    if (msg.type() === 'error') consoleErrors.push(msg.text());
  });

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

  await page.route('https://www.googletagmanager.com/**', (route) => route.abort());
  await page.goto('/');
  await page.waitForLoadState('load');
  await expect(page.locator('#contacto')).toBeVisible();
  await expect(page.locator('#servicios')).toBeVisible();

  const hydrationNoise = [...pageErrors, ...consoleErrors].filter((text) =>
    /hydrat|minified react error #418|minified react error #423|did not match/i.test(text),
  );
  expect(hydrationNoise, `hydration issues: ${hydrationNoise.join('\n')}`).toEqual([]);

  const cls = await page.evaluate(() => (window as unknown as { __dsCls?: number }).__dsCls ?? 0);
  expect(cls).toBeLessThan(0.02);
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
    if (belowFoldCss.length > 0) {
      expect(belowFoldCss.length).toBe(1);
    }
  });

  test('home: hidratación sin error y CLS bajo (móvil 390×844)', async ({ page }) => {
    await assertHydrationAndCls(page, { width: 390, height: 844 });
  });

  test('home: hidratación sin error y CLS bajo (desktop 1440×900)', async ({ page }) => {
    await assertHydrationAndCls(page, { width: 1440, height: 900 });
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
});