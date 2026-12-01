import cors from 'cors';
import express from 'express';
import { sendContactEmail, isSmtpConfigured } from './mailer.js';
import { createRateLimiter } from './rateLimit.js';
import { contactApiBodySchema } from './schemas/contactSchema.js';

/** Frontend (Hostinger); el API vive en api-landing.dinamiceducation.com. */
export const DEFAULT_PRODUCTION_ORIGINS = [
  'https://dinamicsystems.com',
  'https://www.dinamicsystems.com',
] as const;

const DEV_ORIGINS = ['http://localhost:5173', 'http://localhost:3000'] as const;

function normalizeOrigin(origin: string): string {
  return origin.trim().replace(/\/$/, '');
}

export function parseCorsOrigins(isProduction: boolean): Set<string> {
  const origins = new Set<string>();

  if (isProduction) {
    for (const origin of DEFAULT_PRODUCTION_ORIGINS) origins.add(origin);
  }

  const raw = process.env.CORS_ALLOWED_ORIGINS?.trim();
  if (raw) {
    for (const entry of raw.split(',')) {
      const origin = normalizeOrigin(entry);
      if (origin) origins.add(origin);
    }
  }

  if (!isProduction) {
    for (const origin of DEV_ORIGINS) origins.add(origin);
  }

  const legacyExtra = process.env.FRONTEND_ORIGIN?.trim();
  if (legacyExtra) origins.add(normalizeOrigin(legacyExtra));

  return origins;
}

export type CreateAppOptions = {
  isProduction?: boolean;
  rateLimit?: { limit: number; windowMs: number };
  jsonLimit?: string;
};

function clientIp(req: express.Request): string {
  const forwarded = req.headers['x-forwarded-for'];
  if (typeof forwarded === 'string' && forwarded.trim()) {
    return forwarded.split(',')[0]?.trim() || req.ip || 'unknown';
  }
  if (Array.isArray(forwarded) && forwarded[0]) {
    return forwarded[0].split(',')[0]?.trim() || req.ip || 'unknown';
  }
  return req.ip || 'unknown';
}

export function createApp(options: CreateAppOptions = {}): express.Application {
  const isProduction = options.isProduction ?? process.env.NODE_ENV === 'production';
  const allowedOrigins = parseCorsOrigins(isProduction);

  const contactRateLimit = options.rateLimit?.limit ?? (Number(process.env.CONTACT_RATE_LIMIT) || 8);
  const contactRateWindowMs =
    options.rateLimit?.windowMs ?? (Number(process.env.CONTACT_RATE_WINDOW_MS) || 15 * 60 * 1000);
  const checkContactRateLimit = createRateLimiter({
    limit: contactRateLimit,
    windowMs: contactRateWindowMs,
  });

  const app = express();

  if (isProduction) {
    app.set('trust proxy', 1);
  }

  app.use(express.json({ limit: options.jsonLimit ?? '64kb' }));

  app.use(
    cors({
      origin(origin, callback) {
        if (!origin) {
          callback(null, true);
          return;
        }
        if (allowedOrigins.has(normalizeOrigin(origin))) {
          callback(null, true);
          return;
        }
        console.warn('[server] CORS blocked origin', { origin });
        callback(null, false);
      },
      methods: ['GET', 'POST', 'OPTIONS'],
      allowedHeaders: ['Content-Type', 'Authorization'],
      maxAge: 86400,
      optionsSuccessStatus: 204,
    }),
  );

  app.get('/health', (_req, res) => {
    res.status(200).json({ status: 'ok' });
  });

  app.post('/api/contact', async (req, res) => {
    const rate = checkContactRateLimit(clientIp(req));
    if (!rate.allowed) {
      if (rate.retryAfterSec) {
        res.setHeader('Retry-After', String(rate.retryAfterSec));
      }
      res.status(429).json({ error: 'Demasiadas solicitudes. Intentá nuevamente más tarde.' });
      return;
    }

    const parsed = contactApiBodySchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Los datos enviados no son válidos.' });
      return;
    }

    const body = parsed.data;
    const trapRaw = body.botTrap ?? '';
    const trapNormalized = trapRaw.replace(/[\u200B-\u200D\uFEFF]/g, '').trim();
    if (trapNormalized.length > 0) {
      console.warn('[contact] no mail: honeypot (botTrap) no vacío', { length: trapRaw.length });
      res.status(200).json({ ok: true, leadRecorded: false });
      return;
    }

    if (!isSmtpConfigured()) {
      console.error('[contact] SMTP not configured');
      res.status(503).json({ error: 'Servicio temporalmente no disponible.' });
      return;
    }

    const { botTrap: _honeypot, ...mailPayload } = body;
    void _honeypot;

    try {
      const info = await sendContactEmail(mailPayload);
      console.info('[contact] mail sent', { messageId: info.messageId, to: process.env.CONTACT_TO_EMAIL?.trim() });
      const submissionId = crypto.randomUUID();
      res.status(200).json({ ok: true, leadRecorded: true, submissionId });
    } catch (e) {
      console.error('[contact] send failed', e instanceof Error ? e.message : 'unknown');
      res.status(502).json({ error: 'No se pudo enviar el mensaje.' });
    }
  });

  return app;
}