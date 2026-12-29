import { shouldEmitCommercialMeasurementEvents } from '@/lib/analytics/consentPolicy';
import { ADS_CONVERSIONS, GA4_MEASUREMENT_ID } from '@/lib/analytics/conversionConfig';
import { getRouteByPath } from '@/routes';
import { isGtmEnabled } from '@/lib/analytics/gtm';

/**
 * Garantías demostrables en frontend:
 * - Un `generate_lead` por `submissionId` confirmado (memoria + sessionStorage, best-effort).
 * - Bloqueo de envíos simultáneos desde el formulario (`submitInFlightRef`).
 *
 * No garantiza exactly-once comercial: reintentos tras éxito sin respuesta pueden duplicar
 * la solicitud en backend si el servidor no es idempotente (fuera de alcance de este ticket).
 */
const DEDUPE_STORAGE_KEY = 'ds_lead_emitted_submission_ids';
const DEDUPE_MAX = 40;
const IN_SESSION = new Set<string>();

export const CONTACT_FORM_ID = 'contact_evaluation';

export type ConfirmedLeadPayload = {
  submissionId: string;
  formId?: typeof CONTACT_FORM_ID;
  pageType: string;
  operationType?: string;
  pagePath?: string;
  inventoryEvaluation?: boolean;
  locality?: string;
};

type StoredDedupe = { ids: string[] };

function readDedupeIds(): Set<string> {
  const ids = new Set(IN_SESSION);
  if (typeof window === 'undefined') return ids;
  try {
    const raw = sessionStorage.getItem(DEDUPE_STORAGE_KEY);
    if (!raw) return ids;
    const parsed = JSON.parse(raw) as StoredDedupe;
    if (Array.isArray(parsed?.ids)) parsed.ids.forEach((id) => ids.add(id));
  } catch {
    // corrupt → ignore persisted dedupe
  }
  return ids;
}

function persistDedupeId(submissionId: string): void {
  IN_SESSION.add(submissionId);
  if (typeof window === 'undefined') return;
  try {
    const existing = [...readDedupeIds()];
    if (!existing.includes(submissionId)) existing.push(submissionId);
    const trimmed = existing.slice(-DEDUPE_MAX);
    sessionStorage.setItem(DEDUPE_STORAGE_KEY, JSON.stringify({ ids: trimmed }));
  } catch {
    // quota / private mode
  }
}

function wasEmitted(submissionId: string): boolean {
  return readDedupeIds().has(submissionId);
}

function pushDataLayer(payload: Record<string, unknown>): void {
  if (typeof window === 'undefined') return;
  window.dataLayer = window.dataLayer || [];
  (window.dataLayer as Record<string, unknown>[]).push(payload);
}

/**
 * Emite `generate_lead` una sola vez por `submissionId` confirmado por el backend.
 * Sin datos personales: no incluye email, teléfono, nombre, empresa ni texto libre.
 * Campos: event, form_id, lead_type, page_type, transaction_id y, si hay,
 * operation_type (opción cerrada del formulario, no el mensaje).
 */
export function emitGenerateLeadForConfirmedSubmission(payload: ConfirmedLeadPayload): boolean {
  if (!payload.submissionId) return false;
  if (wasEmitted(payload.submissionId)) return false;
  if (!isGtmEnabled() || !shouldEmitCommercialMeasurementEvents()) return false;

  try {
    const { value, currency } = ADS_CONVERSIONS.leadFormPrimary;
    const parameters: Record<string, unknown> = {
      brand: 'systems',
      cta_location: 'form',
      page_path: getRouteByPath(payload.pagePath ?? '')?.path ?? '/404.html',
      event_id: payload.submissionId,
      value,
      currency,
      form_id: payload.inventoryEvaluation ? 'evaluacion_inventarios' : payload.formId ?? CONTACT_FORM_ID,
      lead_type: payload.inventoryEvaluation ? 'evaluacion' : 'contact_form',
      page_type: payload.pageType,
      transaction_id: payload.submissionId,
    };
    const op = payload.operationType?.trim();
    if (op) parameters.operation_type = op;
    const locality = payload.locality?.trim();
    if (payload.inventoryEvaluation && locality && /^[\p{L}\p{M} .,'’()-]{2,120}$/u.test(locality)) {
      parameters.localidad = locality;
    }
    persistDedupeId(payload.submissionId);
    // GTM gestiona Ads con el objeto. El comando va exclusivamente a GA4.
    pushDataLayer({ event: 'generate_lead', ...parameters });
    try {
      window.gtag?.('event', 'generate_lead', { send_to: GA4_MEASUREMENT_ID });
    } catch {
      // El fallo de GA4 no invalida el envío confirmado ni el evento de GTM.
    }
    return true;
  } catch {
    return false;
  }
}

/** Pruebas / depuración: reset en memoria (no borra sessionStorage). */
export function resetInMemoryLeadDedupeForTests(): void {
  IN_SESSION.clear();
}