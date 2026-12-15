import { captureAttribution } from '@/lib/analytics/attribution';
import type { Attribution } from '../../server/attribution.js';
import type { ContactFormValues, OperationActiveDuringCount } from '@/lib/contactFormSchema';
import { operationActiveDuringCountValues } from '@/lib/contactFormSchema';

export class ContactSubmissionError extends Error {
  readonly status: number;
  readonly payload: unknown;

  constructor(message: string, status: number, payload?: unknown) {
    super(message);
    this.name = 'ContactSubmissionError';
    this.status = status;
    this.payload = payload;
  }
}

/** Production API host — only used when VITE_DEPLOY_ENV=production and VITE_API_BASE_URL is unset. */
export const PRODUCTION_API_BASE_URL = 'https://api-landing.dinamiceducation.com';

/**
 * Resolve the contact API base URL (no trailing slash).
 *
 * Order:
 * 1. `VITE_API_BASE_URL` if set at build time (required for local, staging, preview).
 * 2. If unset and `VITE_DEPLOY_ENV=production` → production fallback (explicit Hostinger prod only).
 * 3. Otherwise throw — never treat `import.meta.env.PROD` as production deploy.
 */
export function resolveContactApiBaseUrl(): { base: string; source: 'env' | 'production-fallback' } {
  const raw = (import.meta.env.VITE_API_BASE_URL as string | undefined)?.trim();
  if (raw) {
    return { base: raw.replace(/\/$/, ''), source: 'env' };
  }
  const deployEnv = (import.meta.env.VITE_DEPLOY_ENV as string | undefined)?.trim().toLowerCase();
  if (deployEnv === 'production') {
    return { base: PRODUCTION_API_BASE_URL, source: 'production-fallback' };
  }
  throw new ContactSubmissionError(
    'Falta configurar VITE_API_BASE_URL (o VITE_DEPLOY_ENV=production para el fallback de Hostinger)',
    0,
  );
}

function getContactPostUrl(): string {
  const { base, source } = resolveContactApiBaseUrl();
  if (source === 'production-fallback' && typeof console !== 'undefined') {
    console.warn(
      `[contact] VITE_API_BASE_URL unset with VITE_DEPLOY_ENV=production; using ${PRODUCTION_API_BASE_URL}`,
    );
  }
  return `${base}/api/contact`;
}

type ApiErrorBody = { error?: string };

type ApiSuccessBody = {
  ok?: boolean;
  leadRecorded?: boolean;
  submissionId?: string;
};

export type ContactSubmissionResult =
  | { recorded: true; submissionId: string }
  | { recorded: false; reason: 'honeypot' | 'legacy_contract' | 'not_accepted' };

/** UUID v4-style (medición); no aplica al contrato legado sin `submissionId`. */
export const LEAD_SUBMISSION_ID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export function isValidLeadSubmissionId(value: string): boolean {
  return LEAD_SUBMISSION_ID_PATTERN.test(value.trim());
}

function isNonEmptySubmissionId(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0;
}

/**
 * Interpreta la respuesta JSON del backend (compatible con despliegue gradual).
 *
 * Medición (`generate_lead`): solo si `ok`, `leadRecorded === true` y `submissionId` válido.
 * Confirmación comercial al usuario: también con contrato legado `{ ok: true }` o honeypot silencioso.
 */
export function interpretContactApiSuccess(body: unknown, httpStatus: number): ContactSubmissionResult {
  const success = (body ?? {}) as ApiSuccessBody;

  if (success.ok !== true) {
    throw new ContactSubmissionError('Respuesta del servidor incompleta', httpStatus, body);
  }

  if (success.leadRecorded === false) {
    return { recorded: false, reason: 'honeypot' };
  }

  if (success.leadRecorded === true) {
    if (!isNonEmptySubmissionId(success.submissionId)) {
      throw new ContactSubmissionError('Respuesta del servidor incompleta', httpStatus, body);
    }
    const submissionId = success.submissionId.trim();
    if (!isValidLeadSubmissionId(submissionId)) {
      throw new ContactSubmissionError('Respuesta del servidor incompleta', httpStatus, body);
    }
    return { recorded: true, submissionId };
  }

  if (success.leadRecorded === undefined && !('submissionId' in success)) {
    return { recorded: false, reason: 'legacy_contract' };
  }

  if (success.leadRecorded === undefined && success.submissionId !== undefined) {
    throw new ContactSubmissionError('Respuesta del servidor incompleta', httpStatus, body);
  }

  throw new ContactSubmissionError('Respuesta del servidor incompleta', httpStatus, body);
}

export function isContactSubmissionCommerciallySuccessful(result: ContactSubmissionResult): boolean {
  if (result.recorded) return true;
  return result.reason === 'honeypot' || result.reason === 'legacy_contract';
}

/** Eventos de éxito comercial en analytics (no incluye honeypot ni errores). */
export function shouldEmitContactSuccessAnalytics(result: ContactSubmissionResult): boolean {
  return result.recorded || result.reason === 'legacy_contract';
}

export type ContactApiPayload = {
  name: string;
  company: string;
  email: string;
  phone?: string;
  operationType: string;
  message: string;
  locality?: string;
  operationActiveDuringCount?: OperationActiveDuringCount;
  /** Honeypot: debe ir vacío; el servidor ignora el envío si tiene contenido. */
  botTrap?: string;
  attribution?: Attribution;
};

function isOperationActiveValue(value: string): value is OperationActiveDuringCount {
  return (operationActiveDuringCountValues as readonly string[]).includes(value);
}

export function toApiPayload(data: ContactFormValues): ContactApiPayload {
  const locality = data.locality?.trim();
  const active = data.operationActiveDuringCount?.trim() ?? '';
  return {
    name: data.fullName,
    company: data.company,
    email: data.email,
    phone: data.phone,
    operationType: data.operation,
    message: data.message,
    ...(locality ? { locality } : {}),
    ...(isOperationActiveValue(active) ? { operationActiveDuringCount: active } : {}),
    botTrap: data.honeypot ?? '',
  };
}

/**
 * POST JSON al backend Express (`resolveContactApiBaseUrl()` + `/api/contact`).
 */
export async function submitContactConsultation(data: ContactFormValues): Promise<ContactSubmissionResult> {
  const url = getContactPostUrl();
  const attribution = typeof window === 'undefined' ? undefined :
    captureAttribution(window.location.pathname, window.location.search);
  const response = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ ...toApiPayload(data), ...(attribution ? { attribution } : {}) }),
  });

  let body: unknown;
  try {
    body = await response.json();
  } catch {
    body = undefined;
  }

  if (!response.ok) {
    const msg =
      typeof body === 'object' && body !== null && 'error' in body && typeof (body as ApiErrorBody).error === 'string'
        ? (body as ApiErrorBody).error!
        : 'No se pudo enviar la solicitud';
    throw new ContactSubmissionError(msg, response.status, body);
  }

  return interpretContactApiSuccess(body, response.status);
}
