import assert from 'node:assert/strict';
import { after, beforeEach, describe, test } from 'node:test';
import nodemailer from 'nodemailer';
import request from 'supertest';
import { contactApiBodySchema } from './schemas/contactSchema.js';
import { createApp } from './createApp.js';
import { resetMailTransporterForTests } from './mailer.js';
import { resetRateLimitStoreForTests } from './rateLimit.js';

const validPayload = {
  name: 'Test User',
  company: 'Acme SA',
  email: 'test@example.com',
  phone: '+54 11 5555-5555',
  operationType: 'deposito',
  message: 'Necesitamos inventario el próximo mes con alcance parcial.',
  locality: 'CABA',
  operationActiveDuringCount: 'to_define',
  botTrap: '',
} as const;

function withJsonSmtpEnv(run: () => Promise<void> | void): Promise<void> | void {
  const snapshot = { ...process.env };
  process.env.NODE_ENV = 'test';
  process.env.SMTP_JSON_TRANSPORT = 'true';
  process.env.CONTACT_TO_EMAIL = 'leads@dinamicsystems.com';
  process.env.CONTACT_FROM_EMAIL = 'noreply@dinamicsystems.com';
  delete process.env.SMTP_HOST;
  return Promise.resolve()
    .then(run)
    .finally(() => {
      Object.keys(process.env).forEach((key) => delete process.env[key]);
      Object.assign(process.env, snapshot);
      resetMailTransporterForTests();
    });
}

describe('contact API', () => {
  beforeEach(() => {
    resetRateLimitStoreForTests();
    resetMailTransporterForTests();
  });

  test('GET /health returns ok', async () => {
    const app = createApp({ isProduction: false });
    const res = await request(app).get('/health');
    assert.equal(res.status, 200);
    assert.deepEqual(res.body, { status: 'ok' });
  });

  test('POST /api/contact 400 on invalid body', async () => {
    await withJsonSmtpEnv(async () => {
      const app = createApp({ isProduction: false, rateLimit: { limit: 50, windowMs: 60_000 } });
      const res = await request(app).post('/api/contact').send({ name: 'solo nombre' });
      assert.equal(res.status, 400);
    });
  });

  test('POST /api/contact 503 when SMTP is not configured', async () => {
    const snapshot = { ...process.env };
    process.env.NODE_ENV = 'test';
    delete process.env.SMTP_JSON_TRANSPORT;
    delete process.env.SMTP_HOST;
    try {
      const app = createApp({ isProduction: false, rateLimit: { limit: 50, windowMs: 60_000 } });
      const res = await request(app).post('/api/contact').send(validPayload);
      assert.equal(res.status, 503);
    } finally {
      Object.keys(process.env).forEach((key) => delete process.env[key]);
      Object.assign(process.env, snapshot);
    }
  });

  test('POST /api/contact honeypot returns ok without lead', async () => {
    await withJsonSmtpEnv(async () => {
      const app = createApp({ isProduction: false, rateLimit: { limit: 50, windowMs: 60_000 } });
      const res = await request(app)
        .post('/api/contact')
        .send({ ...validPayload, botTrap: 'bot-filled' });
      assert.equal(res.status, 200);
      assert.equal(res.body.ok, true);
      assert.equal(res.body.leadRecorded, false);
    });
  });

  test('POST /api/contact 200 with json transport', async () => {
    await withJsonSmtpEnv(async () => {
      const app = createApp({ isProduction: false, rateLimit: { limit: 50, windowMs: 60_000 } });
      const res = await request(app).post('/api/contact').send(validPayload);
      assert.equal(res.status, 200);
      assert.equal(res.body.ok, true);
      assert.equal(res.body.leadRecorded, true);
      assert.ok(res.body.submissionId);
    });
  });

  test('campaign attribution is sanitized and escaped in the delivered email', async (context) => {
    const payload = {
      ...validPayload,
      attribution: {
        utm_source: ' google ',
        utm_campaign: 'test\r\n<campaign>',
        utm_content: 'reach person%40example.com',
        utm_term: '+54 11 5555-5555',
        gclid: 'TEST_X',
        landing_page: '/servicios/inventarios-fisicos/?email=person@example.com',
        unknown: 'ignored',
      },
    };
    assert.deepEqual(contactApiBodySchema.parse(payload).attribution, {
      utm_source: 'google',
      utm_campaign: 'test<campaign>',
      gclid: 'TEST_X',
      landing_page: '/servicios/inventarios-fisicos/?utm_source=google&utm_campaign=test%3Ccampaign%3E&gclid=TEST_X',
    });
    await withJsonSmtpEnv(async () => {
      const transport = nodemailer.createTransport({ jsonTransport: true });
      const sendMail = transport.sendMail.bind(transport);
      const messages: Array<{ text: string; html: string }> = [];
      context.mock.method(nodemailer, 'createTransport', () => transport);
      context.mock.method(transport, 'sendMail', async (message: Parameters<typeof transport.sendMail>[0]) => {
        const result = await sendMail(message);
        messages.push(JSON.parse(String(result.message)));
        return result;
      });

      await request(createApp({ isProduction: false })).post('/api/contact').send(payload).expect(200);

      assert.equal(messages.length, 1);
      const [{ text, html }] = messages;
      assert.match(text, /Origen de la visita\nutm_source: google\nutm_campaign: test<campaign>\ngclid: TEST_X/);
      assert.match(html, /Origen de la visita<\/td>.*utm_source: google<br\/>utm_campaign: test&lt;campaign&gt;<br\/>gclid: TEST_X/);
      for (const body of [text, html]) {
        assert.match(body, /landing_page: \/servicios\/inventarios-fisicos\/\?utm_source=google/);
        assert.doesNotMatch(body, /person(?:@|%40)example\.com|utm_(?:content|term):|unknown:/);
      }
      assert.doesNotMatch(html, /<campaign>/);
    });
  });

  test('POST /api/contact 429 when rate limit exceeded', async () => {
    await withJsonSmtpEnv(async () => {
      const app = createApp({ isProduction: false, rateLimit: { limit: 2, windowMs: 60_000 } });
      await request(app).post('/api/contact').send(validPayload);
      await request(app).post('/api/contact').send(validPayload);
      const res = await request(app).post('/api/contact').send(validPayload);
      assert.equal(res.status, 429);
    });
  });

  test('POST /api/contact 413 when payload exceeds json limit', async () => {
    await withJsonSmtpEnv(async () => {
      const app = createApp({
        isProduction: false,
        rateLimit: { limit: 50, windowMs: 60_000 },
        jsonLimit: '1kb',
      });
      const res = await request(app)
        .post('/api/contact')
        .set('Content-Type', 'application/json')
        .send({ ...validPayload, message: 'x'.repeat(2048) });
      assert.equal(res.status, 413);
    });
  });

  test('CORS blocks unknown production origin', async () => {
    const app = createApp({ isProduction: true });
    const res = await request(app)
      .options('/api/contact')
      .set('Origin', 'https://evil.example')
      .set('Access-Control-Request-Method', 'POST');
    assert.ok(!res.headers['access-control-allow-origin']);
  });

  test('CORS allows dinamicsystems.com in production', async () => {
    const app = createApp({ isProduction: true });
    const res = await request(app)
      .options('/api/contact')
      .set('Origin', 'https://dinamicsystems.com')
      .set('Access-Control-Request-Method', 'POST');
    assert.equal(res.headers['access-control-allow-origin'], 'https://dinamicsystems.com');
  });
});

after(() => {
  resetRateLimitStoreForTests();
  resetMailTransporterForTests();
});