/**
 * DIN-520 — política de emisión de eventos hacia dataLayer.
 *
 * conservative (A — activa): solo emite con consentimiento `measurement`.
 * advanced (B — preparada): requiere aprobación explícita; misma regla hasta habilitar en deploy.
 */
import { canUseMeasurementCookies } from '@/lib/analytics/consent';

export type MeasurementConsentPolicy = 'conservative' | 'advanced';

export function getMeasurementConsentPolicy(): MeasurementConsentPolicy {
  const raw = (import.meta.env.VITE_MEASUREMENT_CONSENT_POLICY as string | undefined)?.trim().toLowerCase();
  if (raw === 'advanced') return 'advanced';
  return 'conservative';
}

/** Si el frontend puede enviar eventos comerciales al dataLayer (Alternativa A). */
export function shouldEmitCommercialMeasurementEvents(): boolean {
  if (getMeasurementConsentPolicy() === 'advanced') {
    // B: listo para que GTM respete Consent Mode sin second gate en app; no activar en prod sin aprobación.
    return true;
  }
  return canUseMeasurementCookies();
}