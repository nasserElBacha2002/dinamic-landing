/** Versión del payload en localStorage (`ds_cookie_consent`). */
export const COOKIE_CONSENT_STORAGE_KEY = 'ds_cookie_consent';
export const COOKIE_CONSENT_VERSION = 1;

export type CookieConsentChoice = 'essential' | 'measurement';

type StoredConsent = {
  v: number;
  choice: CookieConsentChoice;
};

/** Elección efectiva en la pestaña actual (prevalece si localStorage falla). */
let sessionCookieConsentChoice: CookieConsentChoice | null = null;

declare global {
  interface Window {
    gtag?: (...args: unknown[]) => void;
    dataLayer?: unknown[];
    ga4Gtag?: (...args: unknown[]) => void;
    ga4DataLayer?: unknown[];
    /** Último update Consent Mode v2 aplicado por la app (diagnóstico; no incluye PII). */
    __dsConsentV2?: Record<string, string>;
  }
}

const CONSENT_V2_KEYS = ['ad_storage', 'ad_user_data', 'ad_personalization', 'analytics_storage'] as const;

function publishConsentV2Snapshot(choice: CookieConsentChoice): void {
  if (typeof window === 'undefined') return;
  const granted = choice === 'measurement';
  const snap: Record<string, string> = {};
  for (const key of CONSENT_V2_KEYS) {
    snap[key] = granted ? 'granted' : 'denied';
  }
  window.__dsConsentV2 = snap;
}

function gtagConsent(args: unknown[]): void {
  if (typeof window === 'undefined') return;
  for (const [tag, layer] of [['gtag', 'dataLayer'], ['ga4Gtag', 'ga4DataLayer']] as const) {
    try {
      const [command, key, value] = args;
      const payload = value && typeof value === 'object' ? { ...value } : value;
      if (window[tag]) window[tag](command, key, payload);
      else (window[layer] ??= []).push([command, key, payload]);
    } catch {
      // Una cola bloqueada no debe impedir que se actualice la otra.
    }
  }
}

export function readCookieConsentChoice(): CookieConsentChoice | null {
  if (typeof window === 'undefined') return null;
  if (sessionCookieConsentChoice) return sessionCookieConsentChoice;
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

/**
 * Persiste la preferencia e invalida datos obsoletos cuando sea posible.
 * @returns true si localStorage refleja la elección; false si solo la sesión está actualizada.
 */
export function persistCookieConsentChoice(choice: CookieConsentChoice): boolean {
  if (typeof window === 'undefined') return false;
  sessionCookieConsentChoice = choice;
  const payload: StoredConsent = { v: COOKIE_CONSENT_VERSION, choice };
  try {
    localStorage.setItem(COOKIE_CONSENT_STORAGE_KEY, JSON.stringify(payload));
    return true;
  } catch {
    if (choice === 'essential') {
      invalidateStoredCookieConsentBestEffort();
    }
    return false;
  }
}

/** Elimina preferencia persistida (p. ej. revocación cuando setItem falla con `measurement` antiguo). */
export function invalidateStoredCookieConsentBestEffort(): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.removeItem(COOKIE_CONSENT_STORAGE_KEY);
  } catch {
    // Sin almacenamiento persistente: la pestaña sigue usando `sessionCookieConsentChoice`.
  }
}

export function resetSessionCookieConsentForTests(): void {
  sessionCookieConsentChoice = null;
}

/** Aplica Consent Mode v2 en el navegador (después del default en HTML). */
export function applyCookieConsentChoice(choice: CookieConsentChoice): void {
  publishConsentV2Snapshot(choice);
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
