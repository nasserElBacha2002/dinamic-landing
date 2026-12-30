import { readCookieConsentChoice } from '@/lib/analytics/consent';
import { mountConsentRecovery } from '@/bootstrap/consentRecoveryMount';

const FORM_GUARD_MESSAGE =
  'No pudimos cargar el formulario interactivo. Escribinos a info@dinamicsystems.com o reintentá recargar la página.';

/** Detiene analítica hasta que el banner permita elegir (sin persistir essential por adelantado). */
function pauseAnalyticsUntilCookieChoice(): void {
  if (readCookieConsentChoice()) return;
  const denied = {
    ad_storage: 'denied',
    ad_user_data: 'denied',
    ad_personalization: 'denied',
    analytics_storage: 'denied',
    functionality_storage: 'denied',
    personalization_storage: 'denied',
  };
  try {
    window.gtag?.('consent', 'update', denied);
    window.ga4Gtag?.('consent', 'update', { ...denied });
  } catch {
    // El banner sigue siendo el canal principal de elección.
  }
}

function guardContactForms(): void {
  for (const form of document.querySelectorAll<HTMLFormElement>('#contacto form')) {
    form.setAttribute('method', 'post');
    form.setAttribute('action', '#contacto');
    form.addEventListener(
      'submit',
      (event) => {
        event.preventDefault();
        const status = form.querySelector<HTMLElement>('[aria-live="polite"], [role="status"]');
        if (status) {
          status.textContent = FORM_GUARD_MESSAGE;
          status.focus?.();
        }
      },
      { capture: true },
    );
  }
}

/**
 * Chunk below-fold fallido en carga directa: conserva HTML, monta consentimiento y bloquea GET del formulario.
 */
export function activatePrerenderStaticFallback(): void {
  pauseAnalyticsUntilCookieChoice();
  guardContactForms();
  mountConsentRecovery();
}