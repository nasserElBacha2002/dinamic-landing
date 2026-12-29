import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { expect, test } from '@playwright/test';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const indexHtml = path.join(root, 'dist', 'index.html');

function readHomeHtml(): string {
  if (!fs.existsSync(indexHtml)) {
    throw new Error('dist/index.html missing — run npm run build:validated first');
  }
  return fs.readFileSync(indexHtml, 'utf-8');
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

  test('CSS del chunk below-the-fold enlazado en <head>', () => {
    const html = readHomeHtml();
    expect(html).toMatch(/<link[^>]+rel="stylesheet"[^>]+href="\/assets\/[^"]+\.css"/);
  });

  test('CLS: #contacto no está en contenedor hidden en HTML estático', () => {
    const html = readHomeHtml();
    const contactIdx = html.indexOf('id="contacto"');
    expect(contactIdx).toBeGreaterThan(0);
    const before = html.slice(Math.max(0, contactIdx - 800), contactIdx);
    expect(before).not.toMatch(/<div[^>]*hidden[^>]*>\s*$/i);
  });
});
