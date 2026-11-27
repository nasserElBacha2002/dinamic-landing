import { shouldEmitCommercialMeasurementEvents } from '@/lib/analytics/consentPolicy';
import { resolveGtmContainerId } from '@/lib/analytics/gtmSnippets';

export function getGtmContainerId(): string | undefined {
  return resolveGtmContainerId(import.meta.env.MODE, import.meta.env as Record<string, string | undefined>);
}

export function isGtmEnabled(): boolean {
  return Boolean(getGtmContainerId());
}

function pushDataLayer(payload: Record<string, unknown>): void {
  if (typeof window === 'undefined') return;
  window.dataLayer = window.dataLayer || [];
  (window.dataLayer as Record<string, unknown>[]).push(payload);
}

/** @deprecated Use emitGenerateLeadForConfirmedSubmission from leadMeasurement.ts */
export function pushGenerateLead(): void {
  if (typeof console !== 'undefined') {
    console.warn('[gtm] pushGenerateLead is deprecated; use emitGenerateLeadForConfirmedSubmission');
  }
}

/** Custom events for GTM triggers (Plausible naming preserved separately). */
export function pushGtmCustomEvent(name: string, props?: Record<string, string>): void {
  if (!isGtmEnabled() || !shouldEmitCommercialMeasurementEvents()) return;
  try {
    pushDataLayer({
      event: name,
      ...(props ?? {}),
    });
  } catch {
    // noop
  }
}
