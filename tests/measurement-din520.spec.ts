import { expect, test, type Page } from '@playwright/test';
import type {} from '../src/lib/analytics/consent';

const MEASUREMENT_CONSENT = JSON.stringify({ v: 1, choice: 'measurement' });
const ESSENTIAL_CONSENT = JSON.stringify({ v: 1, choice: 'essential' });

/** No sobrescribe una preferencia ya guardada (p. ej. tras revocar y recargar). */
const INIT_MEASUREMENT_IF_ABSENT = `
  (() => {
    const consent = ${JSON.stringify(MEASUREMENT_CONSENT)};
    if (!localStorage.getItem('ds_cookie_consent')) {
      localStorage.setItem('ds_cookie_consent', consent);
    }
  })();
`;

const INIT_ESSENTIAL_IF_ABSENT = `
  (() => {
    const consent = ${JSON.stringify(ESSENTIAL_CONSENT)};
    if (!localStorage.getItem('ds_cookie_consent')) {
      localStorage.setItem('ds_cookie_consent', consent);
    }
  })();
`;

const UUID_LEAD = '550e8400-e29b-41d4-a716-846655440001';
const UUID_DEDUPE = '6ba7b810-9dad-11d1-80b4-00c04fd430c8';
const UUID_REVOKE_BEFORE = '6ba7b811-9dad-11d1-80b4-00c04fd430c8';
const UUID_REVOKE_AFTER = '6ba7b812-9dad-11d1-80b4-00c04fd430c9';
const UUID_ANALYTICS_FAIL = '123e4567-e89b-12d3-a456-426614174001';
const UUID_DOUBLE = '123e4567-e89b-12d3-a456-426614174002';
const UUID_INVALID_FORMAT = 'not-a-valid-uuid';

const GOOGLE_ABORT = [
  '**://www.googletagmanager.com/**',
  '**://googletagmanager.com/**',
  '**://www.google-analytics.com/**',
  '**://googleads.g.doubleclick.net/**',
  '**://www.googleadservices.com/**',
  '**://www.gstatic.com/**',
];

async function installMeasurementHarness(page: Page) {
  await page.addInitScript(() => {
    const w = window as unknown as {
      __dlEvents: unknown[];
      dataLayer?: unknown[];
    };
    w.__dlEvents = [];
    w.dataLayer = w.dataLayer || [];
    const original = w.dataLayer.push.bind(w.dataLayer);
    w.dataLayer.push = function push(...args: unknown[]) {
      w.__dlEvents.push(...args);
      return original(...args);
    };
  });
  for (const pattern of GOOGLE_ABORT) {
    await page.route(pattern, (route) => route.abort());
  }
}

async function countDataLayerEvent(page: Page, eventName: string): Promise<number> {
  return page.evaluate((name) => (window.dataLayer ?? []).filter((entry) =>
    (entry as { event?: string })?.event === name,
  ).length, eventName);
}

async function eventCommands(page: Page, layer: 'dataLayer' | 'ga4DataLayer', names: string[]) {
  return page.evaluate(({ layer, names }) => (window[layer] ?? []).flatMap((entry) => {
    const command = entry as ArrayLike<unknown>;
    return command?.[0] === 'event' && names.includes(String(command[1])) ? [[command[1], command[2]]] : [];
  }), { layer, names });
}

async function expectLeadEvents(page: Page, count: number) {
  expect(await countDataLayerEvent(page, 'generate_lead')).toBe(count);
  expect(await eventCommands(page, 'dataLayer', ['generate_lead', 'conversion'])).toEqual([]);
  expect(await eventCommands(page, 'ga4DataLayer', ['generate_lead', 'conversion'])).toEqual(
    Array.from({ length: count }, () => ['generate_lead', { send_to: 'G-F8CLYE6SGM' }]),
  );
}

const MEASUREMENT_COOKIE_NAMES = ['_ga', '_gid', '_gat', '_gcl_aw', '_gac_test', 'FPID', 'FPLC'] as const;

async function seedMeasurementCookies(page: Page) {
  await page.context().addCookies(
    MEASUREMENT_COOKIE_NAMES.map((name) => ({
      name,
      value: 'mantener',
      url: 'http://127.0.0.1:4173/',
    })),
  );
}

async function expectMeasurementCookiesKept(page: Page) {
  const names = (await page.context().cookies()).map((cookie) => cookie.name);
  for (const name of MEASUREMENT_COOKIE_NAMES) {
    expect(names, `la cookie ${name} no debería borrarse en advanced`).toContain(name);
  }
  const documentCookie = await page.evaluate(() => document.cookie);
  expect(documentCookie).toContain('_ga=');
  expect(documentCookie).toContain('_gcl_aw=');
}

async function readLastConsentV2Update(page: Page): Promise<Record<string, string> | null> {
  return page.evaluate(() => {
    const snap = (window as unknown as { __dsConsentV2?: Record<string, string> }).__dsConsentV2 ?? null;
    return snap;
  });
}

async function getSpaPageViewPayloads(page: Page): Promise<Record<string, unknown>[]> {
  return page.evaluate(() => {
    const w = window as unknown as { __dlEvents?: unknown[] };
    return (w.__dlEvents ?? []).filter(
      (e) => e && typeof e === 'object' && (e as Record<string, unknown>).event === 'spa_page_view',
    ) as Record<string, unknown>[];
  });
}

async function waitForContactFormReady(page: Page) {
  await expect(page.locator('#contacto')).toBeVisible();
  await page.waitForFunction(() => {
    const btn = document.querySelector('#contacto button[type="submit"]') as HTMLButtonElement | null;
    if (!btn) return false;
    return Object.keys(btn).some((key) => key.startsWith('__reactFiber') || key.startsWith('__reactProps'));
  });
}

async function expectContactCommercialError(page: Page) {
  const status = page.locator('#contacto [aria-live="polite"]');
  await expect(status).toContainText('No pudimos enviar la solicitud', { timeout: 8000 });
  await expect(page.getByText('No pudimos enviar la solicitud', { exact: true }).first()).toBeVisible({
    timeout: 8000,
  });
}

async function fillMinimalContact(page: Page) {
  await waitForContactFormReady(page);
  await page.locator('#contacto').getByLabel('Nombre').fill('Prueba QA');
  await page.locator('#contacto').getByLabel('Empresa').fill('Empresa Test');
  await page.locator('#contacto').getByLabel('Email').fill('qa-secret@example.com');
  await page.locator('#contacto').getByLabel('Teléfono').fill('+54 11 0000 0000');
  await page.locator('#contacto').getByLabel('Tipo de operación').click();
  await page.getByRole('option', { name: 'Retail / Tiendas' }).click();
}

async function expectConsentState(page: Page, command: 'default' | 'update', granted: boolean) {
  const states = await page.evaluate((command) => [window.dataLayer, window.ga4DataLayer].map((layer) =>
    (layer ?? []).flatMap((entry) => {
      const c = entry as ArrayLike<unknown>;
      return c[0] === 'consent' && c[1] === command ? [c[2]] : [];
    }),
  ), command);
  expect(states[0]).toEqual(states[1]);
  if (command === 'default') expect(states[0]).toHaveLength(1);
  const ads = granted ? 'granted' : 'denied';
  expect(states[0].at(-1)).toMatchObject({
    analytics_storage: command === 'default' ? 'granted' : ads,
    ad_storage: ads, ad_user_data: ads, ad_personalization: ads,
  });
}

async function readGenerateLeadPayloads(page: Page): Promise<Record<string, unknown>[]> {
  return page.evaluate(() => {
    const w = window as unknown as { __dlEvents?: unknown[] };
    return (w.__dlEvents ?? []).filter(
      (entry): entry is Record<string, unknown> =>
        !!entry && typeof entry === 'object' && (entry as Record<string, unknown>).event === 'generate_lead',
    );
  });
}

async function assertGenerateLeadHasNoPersonalData(page: Page, secrets: string[]) {
  const leads = await readGenerateLeadPayloads(page);
  expect(leads.length).toBeGreaterThan(0);
  const allowed = ['event', 'form_id', 'lead_type', 'page_type', 'transaction_id', 'operation_type', 'event_id', 'brand', 'cta_location', 'page_path', 'value', 'currency'];
  for (const lead of leads) {
    expect(Object.keys(lead).sort()).toEqual([...allowed].sort());
    const serialized = JSON.stringify(lead);
    for (const secret of secrets) {
      expect(serialized).not.toContain(secret);
    }
    expect(serialized).not.toMatch(/@/);
  }
}

async function assertNoPiiInDataLayer(page: Page, secrets: string[]) {
  const serialized = await page.evaluate(() => {
    const w = window as unknown as { __dlEvents?: unknown[] };
    const parts: string[] = [];
    for (const entry of w.__dlEvents ?? []) {
      if (!entry || typeof entry !== 'object' || Array.isArray(entry)) continue;
      for (const [key, value] of Object.entries(entry as Record<string, unknown>)) {
        if (typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean') {
          parts.push(`${key}=${String(value)}`);
        }
      }
    }
    return parts.join('\n');
  });
  for (const secret of secrets) {
    expect(serialized).not.toContain(secret);
  }
  expect(serialized).not.toMatch(/qa-secret@example\.com/i);
}

test.describe('DIN-520 measurement isolation', () => {
  test.beforeEach(async ({ page }) => {
    await installMeasurementHarness(page);
  });

  test('successful submit + measurement consent → one generate_lead', async ({ page }) => {
    await page.addInitScript(INIT_MEASUREMENT_IF_ABSENT);

    await page.route('**/api/contact', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ ok: true, leadRecorded: true, submissionId: UUID_LEAD }),
      });
    });

    await page.goto('/#contacto', { waitUntil: 'domcontentloaded' });
    await fillMinimalContact(page);
    await page.locator('#contacto button[type="submit"]').click();
    await expect(page.getByText('Solicitud enviada')).toBeVisible({ timeout: 8000 });
    await expectLeadEvents(page, 1);
    expect(await countDataLayerEvent(page, 'contact_form_success')).toBe(1);
    const secrets = ['Prueba QA', 'Empresa Test', '+54 11 0000 0000', '(Formulario reducido: sin mensaje del usuario)'];
    await assertNoPiiInDataLayer(page, secrets);
    await assertGenerateLeadHasNoPersonalData(page, secrets);
  });

  test('essential: un generate_lead, sin datos personales', async ({ page }) => {
    await page.addInitScript(INIT_ESSENTIAL_IF_ABSENT);

    await page.route('**/api/contact', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ ok: true, leadRecorded: true, submissionId: UUID_DEDUPE }),
      });
    });

    await page.goto('/#contacto');
    await fillMinimalContact(page);
    await page.locator('#contacto button[type="submit"]').click();
    await expect(page.getByText('Solicitud enviada')).toBeVisible({ timeout: 8000 });
    await expectLeadEvents(page, 1);
    expect(await countDataLayerEvent(page, 'contact_form_success')).toBe(1);
    const secrets = ['Prueba QA', 'Empresa Test', '+54 11 0000 0000', '(Formulario reducido: sin mensaje del usuario)'];
    await assertNoPiiInDataLayer(page, secrets);
    await assertGenerateLeadHasNoPersonalData(page, secrets);
  });

  test('sin elección: un generate_lead, sin datos personales', async ({ page }) => {
    await page.addInitScript(() => {
      localStorage.removeItem('ds_cookie_consent');
    });

    await page.route('**/api/contact', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ ok: true, leadRecorded: true, submissionId: UUID_LEAD }),
      });
    });

    await page.goto('/#contacto');
    const banner = page.locator('aside.ds-cookie-consent');
    await expect(banner).toBeVisible({ timeout: 8000 });
    await banner.evaluate((el) => {
      (el as HTMLElement).style.display = 'none';
    });
    await fillMinimalContact(page);
    await page.locator('#contacto button[type="submit"]').click();
    await expect(page.getByText('Solicitud enviada')).toBeVisible({ timeout: 8000 });
    expect(await page.evaluate(() => localStorage.getItem('ds_cookie_consent'))).toBeNull();
    await expectLeadEvents(page, 1);
    await assertGenerateLeadHasNoPersonalData(page, [
      'Prueba QA',
      'Empresa Test',
      '+54 11 0000 0000',
      '(Formulario reducido: sin mensaje del usuario)',
    ]);
  });

  test('HTTP error → zero generate_lead', async ({ page }) => {
    await page.addInitScript(INIT_MEASUREMENT_IF_ABSENT);

    await page.route('**/api/contact', async (route) => {
      await route.fulfill({ status: 502, body: JSON.stringify({ error: 'fail' }) });
    });

    await page.goto('/#contacto');
    await fillMinimalContact(page);
    await page.locator('#contacto button[type="submit"]').click();
    await expectContactCommercialError(page);
    await expectLeadEvents(page, 0);
  });

  test('two API responses with same submissionId → one generate_lead', async ({ page }) => {
    await page.addInitScript(INIT_MEASUREMENT_IF_ABSENT);

    let calls = 0;
    await page.route('**/api/contact', async (route) => {
      calls += 1;
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ ok: true, leadRecorded: true, submissionId: UUID_DEDUPE }),
      });
    });

    await page.goto('/#contacto');
    await fillMinimalContact(page);
    const btn = page.locator('#contacto button[type="submit"]');
    await btn.click();
    await expect(page.getByText('Solicitud enviada').first()).toBeVisible({ timeout: 8000 });
    await fillMinimalContact(page);
    await btn.click();
    await expect(page.getByText('Solicitud enviada').first()).toBeVisible({ timeout: 8000 });
    expect(calls).toBe(2);
    await expectLeadEvents(page, 1);
    expect(await readGenerateLeadPayloads(page)).toEqual([
      expect.objectContaining({ event: 'generate_lead', event_id: UUID_DEDUPE, transaction_id: UUID_DEDUPE }),
    ]);
  });

  test('footer opens cookie preferences', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('button', { name: 'Configuración de cookies' }).click();
    const dialog = page.getByRole('dialog', { name: 'Configuración de cookies' });
    await expect(dialog).toBeVisible();
    await expect(dialog).toContainText('Google LLC');
    await expect(dialog).toContainText('señales sin cookies');
    await expect(dialog).toContainText('_ga');
    await expect(dialog).toContainText('_gcl_*');
    await expect(dialog).toContainText('no incluye datos personales');
    await expect(dialog).toContainText('2 de diciembre de 2026');
    await expect(dialog).not.toContainText('Eliminamos cookies');
  });

  test('cookie banner hides after accept and essential', async ({ page }) => {
    await page.addInitScript(() => {
      localStorage.removeItem('ds_cookie_consent');
    });
    await page.goto('/');
    const banner = page.locator('aside.ds-cookie-consent');
    await expect(banner).toBeVisible({ timeout: 8000 });
    await expect(banner).toContainText('Cookies analíticas por defecto');
    await expect(banner).toContainText('publicidad solo si aceptás');
    await expectConsentState(page, 'default', false);
    await page.getByRole('button', { name: 'Aceptar cookies de medición' }).click();
    await expect(banner).toHaveCount(0);
    const granted = await readLastConsentV2Update(page);
    expect(granted?.ad_storage).toBe('granted');
    expect(granted?.analytics_storage).toBe('granted');
    expect(granted?.ad_user_data).toBe('granted');
    expect(granted?.ad_personalization).toBe('granted');
    await expectConsentState(page, 'update', true);

    await page.addInitScript(() => {
      localStorage.removeItem('ds_cookie_consent');
    });
    await page.goto('/');
    await expect(banner).toBeVisible({ timeout: 8000 });
    await seedMeasurementCookies(page);
    await page.getByRole('button', { name: 'Solo necesarias' }).click();
    await expect(banner).toHaveCount(0);
    const denied = await readLastConsentV2Update(page);
    expect(denied?.ad_storage).toBe('denied');
    expect(denied?.analytics_storage).toBe('denied');
    expect(denied?.ad_user_data).toBe('denied');
    expect(denied?.ad_personalization).toBe('denied');
    await expectConsentState(page, 'update', false);
    await expectMeasurementCookiesKept(page);
  });

  for (const choice of ['essential', 'measurement'] as const) {
    test(`restore ${choice} before GA4 config on reload`, async ({ page }) => {
      await page.goto('/');
      const name = choice === 'essential' ? 'Solo necesarias' : 'Aceptar cookies de medición';
      await page.getByRole('button', { name }).click();
      await page.reload();
      await expect(page.locator('aside.ds-cookie-consent')).toHaveCount(0);
      await expectConsentState(page, 'default', false);
      await expectConsentState(page, 'update', choice === 'measurement');
      const restored = await page.evaluate(() => [window.dataLayer, window.ga4DataLayer].map((layer, index) => {
        const commands = (layer ?? []) as (ArrayLike<unknown> & { event?: string })[];
        const start = commands.findIndex((c) => index === 0 ? c.event === 'gtm.js' : c[0] === 'config');
        return start < 0 ? null : commands.slice(0, start)
          .filter((c) => c[0] === 'consent').map((c) => [c[1], c[2]]);
      }));
      const value = choice === 'measurement' ? 'granted' : 'denied';
      for (const sequence of restored) {
        expect(sequence).toEqual([
          ['default', expect.objectContaining({ analytics_storage: 'granted', ad_storage: 'denied' })],
          ['update', expect.objectContaining({
            analytics_storage: value, ad_storage: value, ad_user_data: value, ad_personalization: value,
          })],
        ]);
      }
    });
  }

  test('validation and network failure emit no lead', async ({ page }) => {
    await page.addInitScript(INIT_ESSENTIAL_IF_ABSENT);
    let posts = 0;
    await page.route('**/api/contact', (route) => {
      posts++;
      return route.abort();
    });
    await page.goto('/#contacto');
    const submit = page.locator('#contacto button[type="submit"]');
    await submit.click();
    await fillMinimalContact(page);
    expect(posts).toBe(0);
    await expectLeadEvents(page, 0);
    await submit.click();
    await expectContactCommercialError(page);
    expect(posts).toBe(1);
    await expectLeadEvents(page, 0);
  });

  test('two distinct confirmations emit one pair each', async ({ page }) => {
    await page.addInitScript(INIT_ESSENTIAL_IF_ABSENT);
    const ids = [UUID_LEAD, UUID_DOUBLE];
    await page.route('**/api/contact', (route) => route.fulfill({
      json: { ok: true, leadRecorded: true, submissionId: ids.shift() },
    }));
    await page.goto('/#contacto');
    for (const count of [1, 2]) {
      await fillMinimalContact(page);
      await page.locator('#contacto button[type="submit"]').click();
      await expect.poll(async () => (await readGenerateLeadPayloads(page)).length).toBe(count);
      await expectLeadEvents(page, count);
    }
  });

  test('ga4Gtag failure preserves GTM and success UI', async ({ page }) => {
    await page.addInitScript(INIT_ESSENTIAL_IF_ABSENT);
    await page.route('**/api/contact', (route) => route.fulfill({
      json: { ok: true, leadRecorded: true, submissionId: UUID_LEAD },
    }));
    await page.goto('/#contacto');
    await fillMinimalContact(page);
    await page.evaluate(() => { window.ga4Gtag = () => { throw new Error('blocked'); }; });
    await page.locator('#contacto button[type="submit"]').click();
    await expect(page.getByText('Solicitud enviada')).toBeVisible();
    expect(await readGenerateLeadPayloads(page)).toHaveLength(1);
  });

  test('revocar a solo necesarias: consent denied, generate_lead igual, cookies intactas', async ({ page }) => {
    await page.goto('/');
    await page.evaluate((consent) => {
      localStorage.setItem('ds_cookie_consent', consent);
    }, MEASUREMENT_CONSENT);
    await page.reload();

    await page.route('**/api/contact', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ ok: true, leadRecorded: true, submissionId: UUID_REVOKE_BEFORE }),
      });
    });

    await page.goto('/#contacto');
    await fillMinimalContact(page);
    await page.locator('#contacto button[type="submit"]').click();
    await expect(page.getByText('Solicitud enviada')).toBeVisible({ timeout: 8000 });
    await expectLeadEvents(page, 1);

    await page.goto('/');
    await seedMeasurementCookies(page);
    await page.getByRole('button', { name: 'Configuración de cookies' }).click();
    await page.getByRole('dialog', { name: 'Configuración de cookies' }).getByRole('button', { name: 'Solo necesarias' }).click();

    const denied = await readLastConsentV2Update(page);
    expect(denied?.ad_storage).toBe('denied');
    expect(denied?.ad_user_data).toBe('denied');
    expect(denied?.ad_personalization).toBe('denied');
    expect(denied?.analytics_storage).toBe('denied');
    await expectConsentState(page, 'update', false);
    await expectMeasurementCookiesKept(page);

    await page.reload();
    const stored = await page.evaluate(() => localStorage.getItem('ds_cookie_consent'));
    expect(stored).toContain('"essential"');

    await page.route('**/api/contact', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ ok: true, leadRecorded: true, submissionId: UUID_REVOKE_AFTER }),
      });
    });

    await page.goto('/#contacto');
    await fillMinimalContact(page);
    await page.locator('#contacto button[type="submit"]').click();
    await expect(page.getByText('Solicitud enviada')).toBeVisible({ timeout: 8000 });
    await expectLeadEvents(page, 1);
    expect(await countDataLayerEvent(page, 'contact_form_success')).toBe(1);
    await assertGenerateLeadHasNoPersonalData(page, [
      'Prueba QA',
      'Empresa Test',
      '+54 11 0000 0000',
      '(Formulario reducido: sin mensaje del usuario)',
    ]);
  });

  test('revoke works when localStorage setItem is blocked', async ({ page }) => {
    await page.addInitScript(() => {
      const orig = Storage.prototype.setItem;
      Storage.prototype.setItem = function (key: string, value: string) {
        if (key === 'ds_cookie_consent') throw new DOMException('QuotaExceeded', 'QuotaExceededError');
        return orig.call(this, key, value);
      };
      localStorage.removeItem('ds_cookie_consent');
    });

    let contactCalls = 0;
    await page.route('**/api/contact', async (route) => {
      contactCalls += 1;
      const submissionId = contactCalls === 1 ? UUID_REVOKE_BEFORE : UUID_REVOKE_AFTER;
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ ok: true, leadRecorded: true, submissionId }),
      });
    });

    await page.goto('/');
    await page.getByRole('button', { name: 'Aceptar cookies de medición' }).click();
    await page.goto('/#contacto');
    await fillMinimalContact(page);
    await page.locator('#contacto button[type="submit"]').click();
    await expect(page.getByText('Solicitud enviada')).toBeVisible({ timeout: 8000 });
    await expectLeadEvents(page, 1);

    await page.goto('/');
    await page.getByRole('button', { name: 'Configuración de cookies' }).click();
    await page.getByRole('dialog', { name: 'Configuración de cookies' }).getByRole('button', { name: 'Solo necesarias' }).click();
    expect(await page.evaluate(() => localStorage.getItem('ds_cookie_consent'))).toBeNull();

    await page.goto('/#contacto');
    await fillMinimalContact(page);
    await page.locator('#contacto button[type="submit"]').click();
    await expect(page.getByText('Solicitud enviada')).toBeVisible({ timeout: 8000 });
    await expectLeadEvents(page, 1);
  });

  test('Consent Mode default con analítica y sin publicidad antes de GTM', async ({ page }) => {
    const html = await (await page.request.get('/')).text();
    const defaultIndex = html.indexOf('id="ds-gtm-consent-default"');
    const gtmIndex = html.indexOf('googletagmanager.com/gtm.js');
    expect(defaultIndex).toBeGreaterThan(-1);
    expect(gtmIndex).toBeGreaterThan(defaultIndex);
    expect(html.match(/id="ds-gtm-consent-default"/g) ?? []).toHaveLength(1);
    expect(html.match(/googletagmanager\.com\/gtm\.js/g) ?? []).toHaveLength(1);
    const defaultBlock = html.slice(defaultIndex, html.indexOf('id="ds-gtm-consent-restore"'));
    expect(defaultBlock).toContain("analytics_storage: 'granted'");
    for (const key of ['ad_storage', 'ad_user_data', 'ad_personalization']) {
      expect(defaultBlock).toContain(`${key}: 'denied'`);
    }
    expect(defaultBlock).toContain("dsConsent('set', 'ads_data_redaction', true)");
    expect(defaultBlock).toContain("dsConsent('set', 'url_passthrough', true)");
    expect(html).toContain('GTM-N7NS8Z47');
    expect(html).toContain('G-F8CLYE6SGM');
    expect(html).not.toContain('G-1H3KHWMSHE');
    expect(html).not.toContain('AW-18609278201');
  });

  test('honeypot response → no success analytics events', async ({ page }) => {
    await page.addInitScript(INIT_MEASUREMENT_IF_ABSENT);

    await page.route('**/api/contact', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ ok: true, leadRecorded: false }),
      });
    });

    await page.goto('/#contacto');
    await fillMinimalContact(page);
    await page.locator('#contacto button[type="submit"]').click();
    await expect(page.getByText('Solicitud enviada')).toBeVisible({ timeout: 8000 });
    await expectLeadEvents(page, 0);
    expect(await countDataLayerEvent(page, 'contact_form_success')).toBe(0);
  });

  test('invalid submissionId UUID → commercial error without generate_lead', async ({ page }) => {
    await page.addInitScript(INIT_MEASUREMENT_IF_ABSENT);

    await page.route('**/api/contact', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ ok: true, leadRecorded: true, submissionId: UUID_INVALID_FORMAT }),
      });
    });

    await page.goto('/#contacto');
    await fillMinimalContact(page);
    await page.locator('#contacto button[type="submit"]').click();
    await expectContactCommercialError(page);
    await expectLeadEvents(page, 0);
  });

  test('functional error HTTP 200 → commercial error', async ({ page }) => {
    await page.addInitScript(INIT_MEASUREMENT_IF_ABSENT);

    await page.route('**/api/contact', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ ok: true, leadRecorded: true }),
      });
    });

    await page.goto('/#contacto');
    await fillMinimalContact(page);
    await page.locator('#contacto button[type="submit"]').click();
    await expectContactCommercialError(page);
    await expectLeadEvents(page, 0);
  });

  test('legacy backend contract → success UI without generate_lead', async ({ page }) => {
    await page.addInitScript(INIT_MEASUREMENT_IF_ABSENT);

    await page.route('**/api/contact', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ ok: true }),
      });
    });

    await page.goto('/#contacto');
    await fillMinimalContact(page);
    await page.locator('#contacto button[type="submit"]').click();
    await expect(page.getByText('Solicitud enviada')).toBeVisible({ timeout: 8000 });
    await expectLeadEvents(page, 0);
    expect(await countDataLayerEvent(page, 'contact_form_success')).toBe(1);
  });

  test('analytics failure does not block commercial success', async ({ page }) => {
    await page.addInitScript(INIT_MEASUREMENT_IF_ABSENT);

    await page.route('**/api/contact', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ ok: true, leadRecorded: true, submissionId: UUID_ANALYTICS_FAIL }),
      });
    });

    await page.goto('/#contacto', { waitUntil: 'domcontentloaded' });
    await page.evaluate(() => {
      const w = window as unknown as { dataLayer: { push: (...args: unknown[]) => number } | unknown[] };
      w.dataLayer = {
        push: () => {
          throw new Error('dataLayer blocked for test');
        },
      };
    });
    await fillMinimalContact(page);
    await page.locator('#contacto button[type="submit"]').click();
    await expect(page.getByText('Solicitud enviada')).toBeVisible({ timeout: 8000 });
  });

  test('double click does not issue concurrent POST', async ({ page }) => {
    await page.addInitScript(INIT_ESSENTIAL_IF_ABSENT);

    let posts = 0;
    await page.route('**/api/contact', async (route) => {
      posts += 1;
      await new Promise((r) => setTimeout(r, 400));
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ ok: true, leadRecorded: true, submissionId: UUID_DOUBLE }),
      });
    });

    await page.goto('/#contacto');
    await fillMinimalContact(page);
    const btn = page.locator('#contacto button[type="submit"]');
    await btn.click({ clickCount: 2 });
    await expect(page.getByText('Solicitud enviada')).toBeVisible({ timeout: 12000 });
    expect(posts).toBe(1);
    await expectLeadEvents(page, 1);
  });

  test('SPA page views: exact count, no hash-only, sanitized query', async ({ page }) => {
    await page.addInitScript(INIT_MEASUREMENT_IF_ABSENT);

    const sensitiveQuery =
      '?email=leak%40example.com&phone=54115551234&gclid=abc123&utm_source=google&custom=dropme#ignored';
    await page.goto('/' + sensitiveQuery, { waitUntil: 'domcontentloaded' });

    const afterLanding = await countDataLayerEvent(page, 'spa_page_view');
    expect(afterLanding).toBe(1);

    const payloads = await getSpaPageViewPayloads(page);
    const first = payloads[0] ?? {};
    expect(String(first.page_path ?? '')).toContain('gclid=abc123');
    expect(String(first.page_path ?? '')).toContain('utm_source=google');
    expect(String(first.page_path ?? '')).not.toMatch(/leak@example/i);
    expect(String(first.page_path ?? '')).not.toMatch(/phone=/i);
    expect(String(first.page_path ?? '')).not.toContain('#');
    expect(String(first.page_location ?? '')).not.toMatch(/leak@example/i);

    // Cambiar solo el hash conserva la consulta y el documento actual.
    await page.evaluate(() => { window.location.hash = 'inicio'; });
    await expect(page).toHaveURL(/#inicio$/);
    expect(await eventCommands(page, 'ga4DataLayer', ['page_view'])).toEqual([
      ['page_view', expect.objectContaining({ page_path: first.page_path, page_location: first.page_location })],
    ]);
    expect(await countDataLayerEvent(page, 'spa_page_view')).toBe(1);

    // El enlace elimina la consulta y carga un documento nuevo con la atribución inicial.
    await page.locator('header a[href="/#contacto"]').first().click();
    await expect(page.locator('#contacto')).toBeInViewport();
    expect(await countDataLayerEvent(page, 'spa_page_view')).toBe(1);
    const views = await eventCommands(page, 'ga4DataLayer', ['page_view']);
    expect(views).toHaveLength(1);
    const view = views[0][1] as { page_path: string; page_location: string };
    const url = new URL(view.page_location);
    expect(view.page_path).toBe(url.pathname + url.search);
    expect([...url.searchParams].sort()).toEqual([['gclid', 'abc123'], ['utm_source', 'google']]);

    await page.locator('header').getByRole('button', { name: /Servicios/i }).click();
    await page.getByRole('menuitem').first().click();
    await expect(page).toHaveURL(/\/servicios\//);
    await expect.poll(async () => countDataLayerEvent(page, 'spa_page_view')).toBe(2);

    await page.locator('header').getByRole('link', { name: 'Inicio' }).click();
    await expect(page).toHaveURL(/\/$/);
    await expect.poll(async () => countDataLayerEvent(page, 'spa_page_view')).toBe(3);
  });

  test('re-selecting measurement does not duplicate spa_page_view', async ({ page }) => {
    await page.goto('/');
    await page.evaluate(() => {
      localStorage.setItem('ds_cookie_consent', JSON.stringify({ v: 1, choice: 'measurement' }));
    });
    await page.reload();
    expect(await countDataLayerEvent(page, 'spa_page_view')).toBe(1);

    await page.getByRole('button', { name: 'Configuración de cookies' }).click();
    await page.getByRole('dialog', { name: 'Configuración de cookies' }).getByRole('button', { name: 'Aceptar cookies de medición' }).click();
    expect(await countDataLayerEvent(page, 'spa_page_view')).toBe(1);
  });

  test('accepting cookies adds only the GTM view without repeating the GA4 view', async ({ page }) => {
    await page.addInitScript(() => {
      localStorage.removeItem('ds_cookie_consent');
    });
    await page.goto('/');
    expect(await countDataLayerEvent(page, 'spa_page_view')).toBe(0);
    const initial = await eventCommands(page, 'ga4DataLayer', ['page_view']);
    expect(initial).toEqual([['page_view', expect.objectContaining({ page_path: '/', send_to: 'G-F8CLYE6SGM' })]]);

    await page.getByRole('button', { name: 'Aceptar cookies de medición' }).click();
    expect(await countDataLayerEvent(page, 'spa_page_view')).toBe(1);
    expect(await eventCommands(page, 'ga4DataLayer', ['page_view'])).toEqual(initial);

    await page.locator('header').getByRole('button', { name: /Servicios/i }).click();
    await page.getByRole('menuitem').first().click();
    await expect(page).toHaveURL(/\/servicios\//);
    await expect.poll(async () => countDataLayerEvent(page, 'spa_page_view')).toBe(2);
    expect(await eventCommands(page, 'ga4DataLayer', ['page_view'])).toHaveLength(2);
    expect(await eventCommands(page, 'dataLayer', ['page_view'])).toEqual([]);
  });
});
test('DIN-667 pushes one inventory lead object for GTM and keeps click conversions direct', async ({ page }) => {
  await installMeasurementHarness(page);
  await page.addInitScript(INIT_MEASUREMENT_IF_ABSENT);
  await page.route('**/api/contact', async (route) => {
    expect(route.request().postDataJSON().attribution).toEqual({
      gclid: 'TEST_X',
      utm_source: 'google',
      landing_page: '/servicios/inventarios-fisicos?utm_source=google&gclid=TEST_X',
    });
    await route.fulfill({ json: { ok: true, leadRecorded: true, submissionId: UUID_LEAD } });
  });
  await page.goto('/servicios/inventarios-fisicos/?gclid=TEST_X&utm_source=google');
  await expect(page.locator('main').getByRole('link', { name: 'Solicitá una evaluación', exact: true })).toHaveAttribute('href', '#contacto');
  await fillMinimalContact(page);
  await page.locator('#contacto button[type="submit"]').click();
  await expect(page.getByText('Solicitud enviada')).toBeVisible();

  const leads = await readGenerateLeadPayloads(page);
  expect(leads).toHaveLength(1);
  expect(leads[0]).toMatchObject({
    form_id: 'evaluacion_inventarios',
    lead_type: 'evaluacion',
    event_id: UUID_LEAD,
    transaction_id: UUID_LEAD,
    value: 1,
    currency: 'ARS',
  });
  await expectLeadEvents(page, 1);

  const whatsapp = page.locator('#contacto a[href^="https://wa.me/"]');
  await expect(whatsapp).toHaveAttribute('href', 'https://wa.me/541144263813?text=Hola%2C%20quiero%20consultar%20por%20un%20inventario%20f%C3%ADsico');
  for (const selector of ['a[href^="https://wa.me/"]', 'a[href^="tel:"]']) {
    await page.locator(`#contacto ${selector}`).evaluate((anchor) => {
      anchor.addEventListener('click', (event) => event.preventDefault(), { once: true });
      (anchor as HTMLElement).click();
    });
  }
  const names = ['phone_click', 'whatsapp_click', 'conversion'];
  expect(await eventCommands(page, 'ga4DataLayer', names)).toEqual([
    ['whatsapp_click', expect.objectContaining({ cta_location: 'form', brand: 'systems' })],
    ['phone_click', expect.objectContaining({ cta_location: 'form', brand: 'systems' })],
  ]);
  expect(await eventCommands(page, 'dataLayer', names)).toEqual([
    ['conversion', { send_to: 'AW-18573101081/54ykCMvhqMwdEJmQrJhF', value: 1, currency: 'ARS' }],
    ['conversion', { send_to: 'AW-18573101081/0oG9CM7hqMwdEJmQrJhF', value: 1, currency: 'ARS' }],
  ]);
});

test('DIN-667 restores first-touch campaign on the page view after consent', async ({ page }) => {
  await installMeasurementHarness(page);
  await page.goto('/servicios/inventarios-fisicos/?gclid=FIRST&utm_source=google&utm_term=person%40example.com');
  await expect.poll(() => page.evaluate(() => sessionStorage.getItem('ds_attribution'))).toContain('FIRST');
  const path = '/servicios/inventarios-fisicos/';
  await page.goto(`${path}?utm_medium=cpc`);
  await page.getByRole('button', { name: 'Aceptar cookies de medición' }).click();
  const pagePath = `${path}?utm_medium=cpc&utm_source=google&gclid=FIRST`;
  const pageLocation = new URL(pagePath, page.url()).href;
  const views = await page.evaluate(() => {
    return (window.ga4DataLayer ?? []).flatMap((entry) => {
      const command = entry as ArrayLike<unknown>;
      return command?.[0] === 'event' && command[1] === 'page_view' ? [command[2]] : [];
    });
  });
  expect(await eventCommands(page, 'dataLayer', ['page_view'])).toEqual([]);
  expect(views).toEqual([expect.objectContaining({
    send_to: 'G-F8CLYE6SGM',
    page_path: pagePath,
    page_location: pageLocation,
  })]);
  expect(await countDataLayerEvent(page, 'spa_page_view')).toBe(1);
  expect((await getSpaPageViewPayloads(page)).at(-1)).toMatchObject({
    page_path: pagePath,
    page_location: pageLocation,
  });
});

test('DIN-667 keeps a direct first touch when campaign parameters appear later', async ({ page }) => {
  await installMeasurementHarness(page);
  await page.goto('/servicios/inventarios-fisicos/');
  await expect.poll(() => page.evaluate(() => sessionStorage.getItem('ds_attribution'))).not.toBeNull();
  await page.goto('/servicios/inventarios-fisicos/?gclid=LATE&utm_source=google');
  await page.route('**/api/contact', async (route) => {
    expect(route.request().postDataJSON()).not.toHaveProperty('attribution');
    await route.fulfill({ json: { ok: true, leadRecorded: true, submissionId: UUID_LEAD } });
  });
  await fillMinimalContact(page);
  await page.locator('#contacto button[type="submit"]').click();
  await expect(page.getByText('Solicitud enviada')).toBeVisible();
});

for (const choice of ['measurement', 'essential'] as const) {
  test(`DIN-699 home contact actions with ${choice} consent`, async ({ page }) => {
    await installMeasurementHarness(page);
    await page.addInitScript(choice === 'measurement' ? INIT_MEASUREMENT_IF_ABSENT : INIT_ESSENTIAL_IF_ABSENT);
    await page.goto('/');

    const hero = page.locator('#inicio');
    const contact = page.locator('#contacto');
    const primary = hero.getByRole('link', { name: 'Solicitá una evaluación', exact: true });
    await expect(primary).toHaveAttribute('href', '#contacto');
    await expect(primary).toHaveClass(/\bds-header-cta\b/);
    await expect(contact.getByRole('button', { name: 'Enviar solicitud de evaluación' }))
      .toHaveClass(/\bds-header-cta\b/);
    await expect(contact.getByRole('textbox', { name: 'Teléfono' })).toHaveAttribute('required', '');

    const whatsappSelector = 'a[href^="https://wa.me/"], a[href^="https://api.whatsapp.com/"]';
    await expect(page.locator(whatsappSelector)).toHaveCount(2);

    for (const section of [hero, contact]) {
      const whatsapp = section.locator(whatsappSelector);
      const phone = section.getByRole('link', { name: '+54 11 4426 3813', exact: true });
      await expect(whatsapp).toBeVisible();
      await expect(whatsapp).not.toHaveCSS('position', 'fixed');
      await expect(phone).toBeVisible();
      await expect(phone).toHaveAttribute('href', 'tel:+541144263813');

      for (const link of [whatsapp, phone]) {
        await link.evaluate((anchor) => {
          anchor.addEventListener('click', (event) => event.preventDefault(), { once: true });
        });
        await link.click();
      }
    }

    const clicks = await eventCommands(page, 'ga4DataLayer', ['phone_click', 'whatsapp_click']);
    await expectConsentState(page, 'update', choice === 'measurement');
    // La política advanced de producción mantiene los eventos bajo Consent Mode.
    expect(clicks).toEqual([
      ['whatsapp_click', expect.objectContaining({ cta_location: 'hero', brand: 'systems', page_path: '/' })],
      ['phone_click', expect.objectContaining({ cta_location: 'hero', brand: 'systems', page_path: '/' })],
      ['whatsapp_click', expect.objectContaining({ cta_location: 'form', brand: 'systems', page_path: '/' })],
      ['phone_click', expect.objectContaining({ cta_location: 'form', brand: 'systems', page_path: '/' })],
    ]);
  });
}

test('DIN-755: el trigger de Ads por nombre recibe un solo lead', async ({ page }) => {
  await installMeasurementHarness(page);
  await page.addInitScript(INIT_MEASUREMENT_IF_ABSENT);
  await page.route('**/api/contact', (route) => route.fulfill({
    json: { ok: true, leadRecorded: true, submissionId: UUID_LEAD },
  }));
  // Fixture local del trigger de GTM-N7NS8Z47. Tanto los objetos como los comandos
  // de evento lo activan por nombre, independientemente de send_to.
  const conversion = '/pagead/conversion/18573101081/?label=feZtCO_D7bcdEJmQrJhF';
  const requests: string[] = [];
  await page.route('**/pagead/conversion/**', (route) => {
    const url = new URL(route.request().url());
    requests.push(url.pathname + url.search);
    return route.fulfill({ status: 204 });
  });
  await page.route('**/gtm.js?id=GTM-N7NS8Z47', (route) => route.fulfill({
    contentType: 'application/javascript',
    body: `(() => {
      const push = dataLayer.push.bind(dataLayer);
      window.adsRequests = [];
      dataLayer.push = (...entries) => {
        for (const entry of entries) {
          const name = entry[0] === 'event' ? entry[1] : entry.event;
          if (name === 'generate_lead') window.adsRequests.push(fetch(${JSON.stringify(conversion)}));
        }
        return push(...entries);
      };
    })();`,
  }));
  await page.goto('/servicios/inventarios-fisicos/');
  await fillMinimalContact(page);
  await page.locator('#contacto button[type="submit"]').click();
  await expect(page.getByText('Solicitud enviada')).toBeVisible();
  await page.evaluate(async () => {
    await Promise.all((window as unknown as { adsRequests: Promise<Response>[] }).adsRequests);
  });
  expect(requests).toEqual([conversion]);
  await expectLeadEvents(page, 1);
});

for (const width of [320, 390]) {
  test(`DIN-755: texto y controles del banner visibles a ${width}px`, async ({ page }) => {
    await installMeasurementHarness(page);
    await page.setViewportSize({ width, height: width === 390 ? 844 : 568 });
    await page.goto('/');
    const banner = page.locator('aside.ds-cookie-consent');
    await expect(banner).toBeInViewport({ ratio: 1 });
    await page.evaluate(() => document.fonts.ready.then(() => undefined));
    const copy = banner.locator('p');
    expect(await copy.evaluate((node) =>
      node.scrollHeight <= node.clientHeight && node.scrollWidth <= node.clientWidth,
    )).toBe(true);
    for (const name of ['Solo necesarias', 'Aceptar cookies de medición']) {
      const button = banner.getByRole('button', { name });
      await expect(button).toBeInViewport({ ratio: 1 });
      expect((await button.boundingBox())!.height).toBeGreaterThanOrEqual(32);
      await button.click({ trial: true });
    }
    await banner.getByRole('button', { name: 'Privacidad' }).click();
    await expect(page.getByRole('dialog')).toContainText('Analítica por defecto y publicidad solo si aceptás');
  });
}
