/** Versión del payload en localStorage (`ds_cookie_consent`). */
export const COOKIE_CONSENT_STORAGE_KEY = 'ds_cookie_consent';
export const COOKIE_CONSENT_VERSION = 1;

export type CookieConsentChoice = 'essential' | 'measurement';

type StoredConsent = {
  v: number;
  choice: CookieConsentChoice;
};

declare global {
  interface Window {
    gtag?: (...args: unknown[]) => void;
    dataLayer?: unknown[];
  }
}

function gtagConsent(args: unknown[]): void {
  if (typeof window === 'undefined') return;
  window.dataLayer = window.dataLayer || [];
  if (typeof window.gtag === 'function') {
    window.gtag(...args);
    return;
  }
  window.dataLayer.push(args);
}

export function readCookieConsentChoice(): CookieConsentChoice | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = localStorage.getItem(COOKIE_CONSENT_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as StoredConsent;
    if (parsed?.v !== COOKIE_CONSENT_VERSION) return null;
    if (parsed.choice === 'essential' || parsed.choice === 'measurement') return parsed.choice;
    return null;
  } catch {
    return null;
  }
}

export function persistCookieConsentChoice(choice: CookieConsentChoice): void {
  if (typeof window === 'undefined') return;
  const payload: StoredConsent = { v: COOKIE_CONSENT_VERSION, choice };
  localStorage.setItem(COOKIE_CONSENT_STORAGE_KEY, JSON.stringify(payload));
}

/** Aplica Consent Mode v2 en el navegador (después del default en HTML). */
export function applyCookieConsentChoice(choice: CookieConsentChoice): void {
  if (choice === 'measurement') {
    gtagConsent([
      'consent',
      'update',
      {
        ad_storage: 'granted',
        ad_user_data: 'granted',
        ad_personalization: 'granted',
        analytics_storage: 'granted',
        functionality_storage: 'granted',
        personalization_storage: 'granted',
      },
    ]);
    gtagConsent(['set', 'ads_data_redaction', false]);
    return;
  }

  gtagConsent([
    'consent',
    'update',
    {
      ad_storage: 'denied',
      ad_user_data: 'denied',
      ad_personalization: 'denied',
      analytics_storage: 'denied',
      functionality_storage: 'denied',
      personalization_storage: 'denied',
    },
  ]);
  gtagConsent(['set', 'ads_data_redaction', true]);
}

export function canUseMeasurementCookies(): boolean {
  return readCookieConsentChoice() === 'measurement';
}
