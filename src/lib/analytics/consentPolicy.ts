/**
 * DIN-520 — política de emisión de eventos hacia dataLayer.
 *
 * conservative: solo emite si la elección guardada es `measurement`.
 * advanced: emite el evento comercial igual; Consent Mode v2 gobierna las cookies.
 * Nasser aprobó advanced para producción el 2/12/2026.
 *
 * Si VITE_MEASUREMENT_CONSENT_POLICY no está definida, el build de producción
 * (`import.meta.env.PROD`) usa advanced. El resto de los modos queda en conservative.
 */
import { canUseMeasurementCookies } from '@/lib/analytics/consent';

export type MeasurementConsentPolicy = 'conservative' | 'advanced';

export function getMeasurementConsentPolicy(): MeasurementConsentPolicy {
  const raw = (import.meta.env.VITE_MEASUREMENT_CONSENT_POLICY as string | undefined)?.trim().toLowerCase();
  if (raw === 'advanced' || raw === 'conservative') return raw;
  if (import.meta.env.PROD) return 'advanced';
  return 'conservative';
}

/**
 * En advanced no hay un segundo filtro en la app: el dataLayer recibe el evento
 * con o sin banner. En conservative solo con cookies de medición aceptadas.
 */
export function shouldEmitCommercialMeasurementEvents(): boolean {
  if (getMeasurementConsentPolicy() === 'advanced') return true;
  return canUseMeasurementCookies();
}

/** En advanced no se borran cookies de medición: lo resuelve Consent Mode. */
export function shouldClearMeasurementCookiesOnEssential(): boolean {
  return getMeasurementConsentPolicy() !== 'advanced';
}