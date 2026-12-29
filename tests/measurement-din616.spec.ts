import type {} from '../src/lib/analytics/consent';
import { expect, test, type Page } from '@playwright/test';

const GA4_MEASUREMENT_ID = 'G-F8CLYE6SGM';
const MEASUREMENT_CONSENT = JSON.stringify({ v: 1, choice: 'measurement' });
const ESSENTIAL_CONSENT = JSON.stringify({ v: 1, choice: 'essential' });

type GaCollectHit = { url: string; tid: string | null; en: string | null };

function mergeCollectParams(url: string, chunk: string): URLSearchParams {
  const parsed = new URL(url);
  const params = new URLSearchParams(parsed.search);
  const body = new URLSearchParams(chunk);
  for (const [key, value] of body) {
    if (!params.has(key)) params.set(key, value);
  }
  return params;
}

function parseGaCollectHits(url: string, postData: string | null): GaCollectHit[] {
  if (!postData?.includes('\n')) {
    const params = mergeCollectParams(url, postData ?? '');
    return [{ url, tid: params.get('tid'), en: params.get('en') }];
  }
  return postData
    .split(/\n/)
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => {
      const params = mergeCollectParams(url, line);
      return { url, tid: params.get('tid'), en: params.get('en') };
    });
}

async function installGa4RequestCollector(page: Page, opts: { loadGtagJs?: boolean } = {}): Promise<{ hits: GaCollectHit[] }> {
  const hits: GaCollectHit[] = [];
  const loadGtagJs = opts.loadGtagJs ?? false;
  await page.route('**://www.googletagmanager.com/**', async (route) => {
    if (loadGtagJs && route.request().url().includes('/gtag/js')) {
      await route.continue();
      return;
    }
    await route.fulfill({ status: 204, body: '' });
  });
  for (const pattern of [
    '**://stats.g.doubleclick.net/**',
    '**://googleads.g.doubleclick.net/**',
    '**://www.google.com/ccm/**',
    '**://www.googleadservices.com/**',
  ]) {
    await page.route(pattern, (route) => route.fulfill({ status: 204, body: '' }));
  }
  const collectPatterns = [
    '**://analytics.google.com/**',
    '**://www.google-analytics.com/**',
    '**://region1.google-analytics.com/**',
    '**://*.google-analytics.com/**',
  ];
  for (const pattern of collectPatterns) {
    await page.route(pattern, async (route) => {
      for (const hit of parseGaCollectHits(route.request().url(), route.request().postData())) {
        hits.push(hit);
      }
      await route.fulfill({ status: 204, body: '' });
    });
  }
  return { hits };
}

function ga4PageViewHits(hits: GaCollectHit[]): GaCollectHit[] {
  return hits.filter((h) => h.tid === GA4_MEASUREMENT_ID && h.en === 'page_view');
}

async function countDataLayerEvent(page: Page, eventName: string): Promise<number> {
  return page.evaluate(
    ({ name }) => {
      const w = window as unknown as { __dlEvents?: unknown[] };
      const log = w.__dlEvents ?? [];
      return log.filter((entry) => {
        if (entry && typeof entry === 'object' && !Array.isArray(entry)) {
          return (entry as Record<string, unknown>).event === name;
        }
        return false;
      }).length;
    },
    { name: eventName },
  );
}

async function getGtagPageViewParams(page: Page): Promise<Record<string, unknown>[]> {
  return page.evaluate(() => {
    const asList = (entry: unknown): unknown[] | null => {
      if (Array.isArray(entry)) return entry;
      if (entry && typeof entry === 'object' && 'length' in entry) {
        return Array.from(entry as ArrayLike<unknown>);
      }
      if (entry && typeof entry === 'object' && '0' in entry && '1' in entry) {
        const command = entry as Record<string, unknown>;
        return [command['0'], command['1'], command['2']];
      }
      return null;
    };
    const log = window.ga4DataLayer ?? [];
    const out: Record<string, unknown>[] = [];
    for (const entry of log) {
      const list = asList(entry);
      if (!list || list[0] !== 'event' || list[1] !== 'page_view') continue;
      if (list[2] && typeof list[2] === 'object') out.push(list[2] as Record<string, unknown>);
    }
    return out;
  });
}

async function countDataLayerGtagPageViews(page: Page): Promise<number> {
  return page.evaluate(() => {
    const asList = (entry: unknown): unknown[] | null => {
      if (Array.isArray(entry)) return entry;
      if (entry && typeof entry === 'object' && 'length' in entry) {
        return Array.from(entry as ArrayLike<unknown>);
      }
      return null;
    };
    const log = window.ga4DataLayer ?? [];
    return log.filter((entry) => {
      const list = asList(entry);
      return list && list[0] === 'event' && list[1] === 'page_view';
    }).length;
  });
}

async function installDataLayerTap(page: Page) {
  await page.addInitScript(() => {
    const w = window as unknown as { __dlEvents: unknown[]; dataLayer?: unknown[] };
    w.__dlEvents = [];
    w.dataLayer = w.dataLayer || [];
    const original = w.dataLayer.push.bind(w.dataLayer);
    w.dataLayer.push = function push(...args: unknown[]) {
      w.__dlEvents.push(...args);
      return original(...args);
    };
  });
}

async function readConsentCommands(page: Page): Promise<{ command: string; state: Record<string, string> }[]> {
  return page.evaluate(() => {
    const asList = (entry: unknown): unknown[] | null => {
      if (Array.isArray(entry)) return entry;
      if (entry && typeof entry === 'object' && 'length' in entry) {
        return Array.from(entry as ArrayLike<unknown>);
      }
      return null;
    };
    const w = window as unknown as { __dlEvents?: unknown[]; dataLayer?: unknown[] };
    const log = w.__dlEvents ?? w.dataLayer ?? [];
    const out: { command: string; state: Record<string, string> }[] = [];
    for (const entry of log) {
      const list = asList(entry);
      if (!list || list[0] !== 'consent') continue;
      const state = list[2];
      if (!state || typeof state !== 'object') continue;
      out.push({ command: String(list[1]), state: state as Record<string, string> });
    }
    return out;
  });
}

test.describe('DIN-616 GA4 G-F8CLYE6SGM', () => {
  test('dist HTML incluye GA4 después de consent y antes de GTM', async ({ page }) => {
    const html = await (await page.request.get('/')).text();
    const defaultIndex = html.indexOf('id="ds-gtm-consent-default"');
    const restoreIndex = html.indexOf('id="ds-gtm-consent-restore"');
    const ga4Index = html.indexOf('id="ds-ga4-config"');
    const gtmIndex = html.indexOf('id="ds-gtm-head"');
    expect(html).toContain(GA4_MEASUREMENT_ID);
    expect(html).toContain(`gtag/js?id=${GA4_MEASUREMENT_ID}&l=ga4DataLayer`);
    const disableView = html.indexOf("ga4Gtag('set', 'send_page_view', false)");
    const start = html.indexOf("ga4Gtag('js', new Date())");
    const config = html.indexOf("ga4Gtag('config', 'G-F8CLYE6SGM', { send_page_view: false })");
    expect(ga4Index).toBeLessThan(disableView);
    expect(disableView).toBeLessThan(start);
    expect(start).toBeLessThan(config);
    expect(config).toBeLessThan(gtmIndex);
    expect(defaultIndex).toBeLessThan(restoreIndex);
    expect(restoreIndex).toBeLessThan(ga4Index);
    expect(ga4Index).toBeLessThan(gtmIndex);
  });

  test('tres estados de consentimiento: page_view GA4 sin duplicados', async ({ page }) => {
    await installDataLayerTap(page);
    const { hits } = await installGa4RequestCollector(page);

    await page.addInitScript(() => {
      localStorage.removeItem('ds_cookie_consent');
    });
    await page.goto('/', { waitUntil: 'domcontentloaded' });
    const defaultOnly = [...(await readConsentCommands(page))].reverse().find((c) => c.command === 'default');
    expect(defaultOnly?.state.analytics_storage).toBe('granted');
    expect(await countDataLayerGtagPageViews(page)).toBe(0);
    expect(hits.filter((h) => h.tid === GA4_MEASUREMENT_ID && h.en === 'page_view')).toHaveLength(0);

    await page.getByRole('button', { name: 'Aceptar cookies de medición' }).click();
    await expect.poll(async () => countDataLayerGtagPageViews(page)).toBe(1);
    expect(await countDataLayerEvent(page, 'spa_page_view')).toBe(1);
    expect(hits.filter((h) => h.tid === GA4_MEASUREMENT_ID && h.en === 'page_view')).toHaveLength(0);

    await page.locator('header').getByRole('button', { name: /Servicios/i }).click();
    await page.getByRole('menuitem').first().click();
    await expect(page).toHaveURL(/\/servicios\//);
    await expect.poll(async () => countDataLayerGtagPageViews(page)).toBe(2);

    await page.getByRole('button', { name: 'Configuración de cookies' }).click();
    await page.getByRole('dialog', { name: 'Configuración de cookies' }).getByRole('button', { name: 'Solo necesarias' }).click();
    const viewsBeforeEssential = await countDataLayerGtagPageViews(page);
    await page.locator('header').getByRole('link', { name: 'Inicio' }).click();
    await expect(page).toHaveURL(/\/$/);
    expect(await countDataLayerGtagPageViews(page)).toBe(viewsBeforeEssential);
  });

  test('medición preaceptada: collect hacia GA4 con tid (sin tráfico real; fulfill 204)', async ({ page }) => {
    await installDataLayerTap(page);
    const { hits } = await installGa4RequestCollector(page, { loadGtagJs: true });
    await page.addInitScript((consent) => {
      localStorage.setItem('ds_cookie_consent', consent);
    }, MEASUREMENT_CONSENT);

    await page.goto('/', { waitUntil: 'networkidle' });
    await expect.poll(async () => (await getGtagPageViewParams(page)).length).toBeGreaterThanOrEqual(1);

    await page.locator('header').getByRole('button', { name: /Servicios/i }).click();
    await page.getByRole('menuitem', { name: 'Inventarios físicos' }).click();
    await expect(page).toHaveURL(/\/servicios\/inventarios-fisicos\/?$/);

    await expect.poll(async () => (await getGtagPageViewParams(page)).length).toBeGreaterThanOrEqual(2);
    const gtagViews = await getGtagPageViewParams(page);
    expect(gtagViews.length).toBeLessThanOrEqual(2);

    await expect.poll(() => ga4PageViewHits(hits).length).toBeGreaterThanOrEqual(1);
    const ga4PageViews = ga4PageViewHits(hits);
    expect(ga4PageViews.length).toBeLessThanOrEqual(gtagViews.length);
    for (const hit of ga4PageViews) {
      expect(hit.url).toMatch(/google-analytics\.com|analytics\.google\.com/);
      expect(hit.url).not.toMatch(/@/);
    }
  });

  test('medición preaceptada: page_view GA4 en /blog/', async ({ page }) => {
    await installDataLayerTap(page);
    const { hits } = await installGa4RequestCollector(page, { loadGtagJs: true });
    await page.addInitScript((consent) => {
      localStorage.setItem('ds_cookie_consent', consent);
    }, MEASUREMENT_CONSENT);

    await page.goto('/blog/', { waitUntil: 'networkidle' });
    await expect.poll(async () => (await getGtagPageViewParams(page)).length).toBeGreaterThanOrEqual(1);
    await expect.poll(() => ga4PageViewHits(hits).length).toBeGreaterThanOrEqual(1);
    const gtag = await getGtagPageViewParams(page);
    expect(String(gtag[0]?.page_path ?? '')).toMatch(/\/blog\/?/);
  });

  test('solo necesarias: sin page_view adicional en dataLayer', async ({ page }) => {
    await installDataLayerTap(page);
    await page.addInitScript((consent) => {
      localStorage.setItem('ds_cookie_consent', consent);
    }, ESSENTIAL_CONSENT);
    await page.goto('/', { waitUntil: 'domcontentloaded' });
    expect(await countDataLayerGtagPageViews(page)).toBe(0);
    await page.locator('header').getByRole('button', { name: /Servicios/i }).click();
    await page.getByRole('menuitem').first().click();
    await expect(page).toHaveURL(/\/servicios\//);
    expect(await countDataLayerGtagPageViews(page)).toBe(0);
  });
});