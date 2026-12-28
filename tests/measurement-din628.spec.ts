import { expect, test, type Page } from '@playwright/test';

const GA4_MEASUREMENT_ID = 'G-F8CLYE6SGM';
const MEASUREMENT_CONSENT = JSON.stringify({ v: 1, choice: 'measurement' });

const HOME_TITLE = 'Inventarios físicos para depósitos y empresas | Dinamic Systems';
const INVENTARIOS_FISICOS_TITLE = 'Servicio de inventarios físicos | Dinamic Systems';

type GaCollectHit = {
  url: string;
  tid: string | null;
  en: string | null;
  pageTitle: string | null;
  pageLocation: string | null;
  pagePath: string | null;
};

function readCollectParams(url: string, postData: string | null): URLSearchParams {
  const parsed = new URL(url);
  const params = new URLSearchParams(parsed.search);
  if (postData) {
    const body = new URLSearchParams(postData);
    for (const [key, value] of body) {
      if (!params.has(key)) params.set(key, value);
    }
  }
  return params;
}

function parseGaCollectHit(url: string, postData: string | null): GaCollectHit {
  const params = readCollectParams(url, postData);
  const pageTitle = params.get('ep.page_title') ?? params.get('epn.page_title') ?? params.get('dt');
  return {
    url,
    tid: params.get('tid'),
    en: params.get('en'),
    pageTitle,
    pageLocation: params.get('dl'),
    pagePath: params.get('dp'),
  };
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

/** Bloquea collect hacia GA4 (204) y guarda los parámetros observados. */
async function installGa4CollectInterceptor(page: Page): Promise<{ hits: GaCollectHit[] }> {
  const hits: GaCollectHit[] = [];
  await page.route('**://www.googletagmanager.com/**', async (route) => {
    if (route.request().url().includes('/gtag/js')) {
      await route.continue();
      return;
    }
    await route.fulfill({ status: 204, body: '' });
  });
  for (const pattern of [
    '**://analytics.google.com/**',
    '**://www.google-analytics.com/**',
    '**://region1.google-analytics.com/**',
    '**://*.google-analytics.com/**',
  ]) {
    await page.route(pattern, async (route) => {
      hits.push(parseGaCollectHit(route.request().url(), route.request().postData()));
      await route.fulfill({ status: 204, body: '' });
    });
  }
  return { hits };
}

async function getSpaPageViewPayloads(page: Page): Promise<Record<string, unknown>[]> {
  return page.evaluate(() => {
    const w = window as unknown as { __dlEvents?: unknown[] };
    return (w.__dlEvents ?? []).filter(
      (e) => e && typeof e === 'object' && (e as Record<string, unknown>).event === 'spa_page_view',
    ) as Record<string, unknown>[];
  });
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
    const w = window as unknown as { __dlEvents?: unknown[]; dataLayer?: unknown[] };
    const log = w.__dlEvents ?? w.dataLayer ?? [];
    const out: Record<string, unknown>[] = [];
    for (const entry of log) {
      const list = asList(entry);
      if (!list || list[0] !== 'event' || list[1] !== 'page_view') continue;
      if (list[2] && typeof list[2] === 'object') out.push(list[2] as Record<string, unknown>);
    }
    return out;
  });
}

function ga4PageViews(hits: GaCollectHit[]): GaCollectHit[] {
  return hits.filter((h) => h.tid === GA4_MEASUREMENT_ID && h.en === 'page_view');
}

test.describe('DIN-628 GA4 page_view título y location en SPA', () => {
  test('home → inventarios físicos → home: títulos, URLs y sin duplicados', async ({ page }) => {
    await installDataLayerTap(page);
    const { hits } = await installGa4CollectInterceptor(page);
    await page.addInitScript((consent) => {
      localStorage.setItem('ds_cookie_consent', consent);
    }, MEASUREMENT_CONSENT);

    await page.goto('/', { waitUntil: 'networkidle' });

    let gtagViews = await getGtagPageViewParams(page);
    expect(gtagViews).toHaveLength(1);
    expect(gtagViews[0]?.page_title).toBe(HOME_TITLE);
    expect(String(gtagViews[0]?.page_location ?? '')).toMatch(/\/$/);

    const initialCollect = ga4PageViews(hits);
    if (initialCollect.length > 0) {
      expect(initialCollect[0]?.pageTitle).toBe(HOME_TITLE);
    }

    await page.locator('header').getByRole('button', { name: /Servicios/i }).click();
    await page.getByRole('menuitem', { name: 'Inventarios físicos' }).click();
    await expect(page).toHaveURL(/\/servicios\/inventarios-fisicos\/?$/);
    await expect(page).toHaveTitle(INVENTARIOS_FISICOS_TITLE);

    await expect.poll(async () => (await getGtagPageViewParams(page)).length).toBe(2);
    gtagViews = await getGtagPageViewParams(page);
    expect(gtagViews[1]?.page_title).toBe(INVENTARIOS_FISICOS_TITLE);
    expect(String(gtagViews[1]?.page_location ?? '')).toMatch(/\/servicios\/inventarios-fisicos\/?/);
    expect(String(gtagViews[1]?.page_path ?? '')).toMatch(/\/servicios\/inventarios-fisicos\/?/);

    await page.locator('header').getByRole('link', { name: 'Inicio' }).click();
    await expect(page).toHaveURL(/\/$/);

    await expect.poll(async () => (await getGtagPageViewParams(page)).length).toBe(3);
    gtagViews = await getGtagPageViewParams(page);
    expect(gtagViews[2]?.page_title).toBe(HOME_TITLE);
    expect(String(gtagViews[2]?.page_location ?? '')).toMatch(/\/$/);

    expect(gtagViews).toHaveLength(3);
    const spaViews = await getSpaPageViewPayloads(page);
    expect(spaViews).toHaveLength(3);
    expect(spaViews[1]?.page_title).toBe(INVENTARIOS_FISICOS_TITLE);
    expect(String(spaViews[1]?.page_location ?? '')).toMatch(/\/servicios\/inventarios-fisicos\/?/);
    expect(ga4PageViews(hits).length).toBeLessThanOrEqual(gtagViews.length);

    for (const gtag of gtagViews) {
      const location = String(gtag.page_location ?? '');
      const title = String(gtag.page_title ?? '');
      for (const collect of ga4PageViews(hits)) {
        if (collect.pageLocation !== location) continue;
        expect(collect.pageTitle).toBe(title);
      }
    }
  });
});