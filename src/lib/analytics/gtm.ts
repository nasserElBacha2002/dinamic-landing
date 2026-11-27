import { canUseMeasurementCookies } from '@/lib/analytics/consent';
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

/**
 * GA4 recommended event — solo tras envío exitoso del formulario (sin PII).
 */
export function pushGenerateLead(props?: { operation?: string }): void {
  if (!isGtmEnabled() || !canUseMeasurementCookies()) return;
  try {
    const payload: Record<string, unknown> = {
      event: 'generate_lead',
      lead_type: 'contact_form',
    };
    if (props?.operation) payload.operation_type = props.operation;
    pushDataLayer(payload);
  } catch {
    // Never break UX for analytics failures
  }
}

/** Custom events for GTM triggers (Plausible naming preserved separately). */
export function pushGtmCustomEvent(name: string, props?: Record<string, string>): void {
  if (!isGtmEnabled() || !canUseMeasurementCookies()) return;
  try {
    pushDataLayer({
      event: name,
      ...(props ?? {}),
    });
  } catch {
    // noop
  }
}
