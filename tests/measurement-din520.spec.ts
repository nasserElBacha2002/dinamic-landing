import { expect, test, type Page } from '@playwright/test';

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
  return page.evaluate(
    ({ name }) => {
      const w = window as unknown as { __dlEvents?: unknown[] };
      const log = w.__dlEvents ?? [];
      return log.filter((entry) => {
        if (Array.isArray(entry) && (entry[0] === 'consent' || entry[0] === 'set')) return false;
        if (Array.isArray(entry) && typeof entry[0] === 'string' && entry[0] !== 'event') return false;
        if (entry && typeof entry === 'object' && !Array.isArray(entry)) {
          return (entry as Record<string, unknown>).event === name;
        }
        return Array.isArray(entry) && entry[0] === 'event' && entry[1] === name;
      }).length;
    },
    { name: eventName },
  );
}

async function dlGenerateLeadCount(page: Page): Promise<number> {
  return countDataLayerEvent(page, 'generate_lead');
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

async function fillMinimalContact(page: Page) {
  await page.locator('#contacto').getByLabel('Nombre completo').fill('Prueba QA');
  await page.locator('#contacto').getByLabel('Empresa').fill('Empresa Test');
  await page.locator('#contacto').getByLabel('Email profesional').fill('qa-secret@example.com');
  await page.locator('#contacto').getByLabel('Teléfono').fill('+54 11 0000 0000');
  await page.locator('#contacto').getByLabel('Mensaje', { exact: true }).fill('Mensaje de prueba sin PII sensible.');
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
    expect(await dlGenerateLeadCount(page)).toBe(1);
    expect(await countDataLayerEvent(page, 'contact_form_success')).toBe(1);
    await assertNoPiiInDataLayer(page, ['Prueba QA', 'Empresa Test', '+54 11 0000 0000']);
  });

  test('essential consent → zero generate_lead', async ({ page }) => {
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
    expect(await dlGenerateLeadCount(page)).toBe(0);
    expect(await countDataLayerEvent(page, 'contact_form_success')).toBe(0);
  });

  test('HTTP error → zero generate_lead', async ({ page }) => {
    await page.addInitScript(INIT_MEASUREMENT_IF_ABSENT);

    await page.route('**/api/contact', async (route) => {
      await route.fulfill({ status: 502, body: JSON.stringify({ error: 'fail' }) });
    });

    await page.goto('/#contacto');
    await fillMinimalContact(page);
    await page.locator('#contacto button[type="submit"]').click();
    await expect(page.getByText('No pudimos enviar la solicitud', { exact: true }).first()).toBeVisible({
      timeout: 8000,
    });
    expect(await dlGenerateLeadCount(page)).toBe(0);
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
    expect(await dlGenerateLeadCount(page)).toBe(1);
  });

  test('footer opens cookie preferences', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('button', { name: 'Configuración de cookies' }).click();
    await expect(page.getByRole('dialog', { name: 'Configuración de cookies' })).toBeVisible();
  });

  test('cookie banner hides after accept and essential', async ({ page }) => {
    await page.addInitScript(() => {
      localStorage.removeItem('ds_cookie_consent');
    });
    await page.goto('/');
    const banner = page.locator('aside.ds-cookie-consent');
    await expect(banner).toBeVisible({ timeout: 8000 });
    await page.getByRole('button', { name: 'Aceptar cookies de medición' }).click();
    await expect(banner).toHaveCount(0);

    await page.addInitScript(() => {
      localStorage.removeItem('ds_cookie_consent');
    });
    await page.goto('/');
    await expect(banner).toBeVisible({ timeout: 8000 });
    await page.getByRole('button', { name: 'Solo necesarias' }).click();
    await expect(banner).toHaveCount(0);
  });

  test('cookie banner hidden on reload with stored choice', async ({ page }) => {
    await page.addInitScript(INIT_ESSENTIAL_IF_ABSENT);
    await page.goto('/');
    await expect(page.locator('aside.ds-cookie-consent')).toHaveCount(0);
  });

  test('revoke measurement: Consent Mode denied and no new commercial events', async ({ page }) => {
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
    expect(await dlGenerateLeadCount(page)).toBe(1);

    await page.goto('/');
    await page.getByRole('button', { name: 'Configuración de cookies' }).click();
    await page.getByRole('dialog', { name: 'Configuración de cookies' }).getByRole('button', { name: 'Solo necesarias' }).click();

    const denied = await readLastConsentV2Update(page);
    expect(denied?.ad_storage).toBe('denied');
    expect(denied?.ad_user_data).toBe('denied');
    expect(denied?.ad_personalization).toBe('denied');
    expect(denied?.analytics_storage).toBe('denied');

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
    expect(await countDataLayerEvent(page, 'generate_lead')).toBe(0);
    expect(await countDataLayerEvent(page, 'contact_form_success')).toBe(0);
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

    await page.route('**/api/contact', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ ok: true, leadRecorded: true, submissionId: UUID_REVOKE_BEFORE }),
      });
    });

    await page.goto('/');
    await page.getByRole('button', { name: 'Aceptar cookies de medición' }).click();
    await page.goto('/#contacto');
    await fillMinimalContact(page);
    await page.locator('#contacto button[type="submit"]').click();
    await expect(page.getByText('Solicitud enviada')).toBeVisible({ timeout: 8000 });
    expect(await dlGenerateLeadCount(page)).toBe(1);

    await page.goto('/');
    await page.getByRole('button', { name: 'Configuración de cookies' }).click();
    await page.getByRole('dialog', { name: 'Configuración de cookies' }).getByRole('button', { name: 'Solo necesarias' }).click();
    expect(await page.evaluate(() => localStorage.getItem('ds_cookie_consent'))).toBeNull();

    await page.goto('/#contacto');
    await fillMinimalContact(page);
    await page.locator('#contacto button[type="submit"]').click();
    await expect(page.getByText('Solicitud enviada')).toBeVisible({ timeout: 8000 });
    expect(await countDataLayerEvent(page, 'generate_lead')).toBe(0);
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
    expect(await dlGenerateLeadCount(page)).toBe(0);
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
    await expect(page.getByText('No pudimos enviar la solicitud', { exact: true }).first()).toBeVisible({
      timeout: 8000,
    });
    expect(await dlGenerateLeadCount(page)).toBe(0);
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
    await expect(page.getByText('No pudimos enviar la solicitud', { exact: true }).first()).toBeVisible({
      timeout: 8000,
    });
    expect(await dlGenerateLeadCount(page)).toBe(0);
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
    expect(await dlGenerateLeadCount(page)).toBe(0);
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

    await page.locator('header a[href="/#contacto"]').first().click();
    await expect(page.locator('#contacto')).toBeInViewport();
    expect(await countDataLayerEvent(page, 'spa_page_view')).toBe(1);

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

  test('accepting cookies measures current page only (no retroactive views)', async ({ page }) => {
    await page.addInitScript(() => {
      localStorage.removeItem('ds_cookie_consent');
    });
    await page.goto('/');
    expect(await countDataLayerEvent(page, 'spa_page_view')).toBe(0);

    await page.getByRole('button', { name: 'Aceptar cookies de medición' }).click();
    expect(await countDataLayerEvent(page, 'spa_page_view')).toBe(1);

    await page.locator('header').getByRole('button', { name: /Servicios/i }).click();
    await page.getByRole('menuitem').first().click();
    await expect(page).toHaveURL(/\/servicios\//);
    await expect.poll(async () => countDataLayerEvent(page, 'spa_page_view')).toBe(2);
  });
});