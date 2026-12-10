import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { useLocation } from 'react-router-dom';
import {
  applyCookieConsentChoice,
  persistCookieConsentChoice,
  readCookieConsentChoice,
  invalidateStoredCookieConsentBestEffort,
  type CookieConsentChoice,
} from '@/lib/analytics/consent';
import { shouldClearMeasurementCookiesOnEssential } from '@/lib/analytics/consentPolicy';
import { clearThirdPartyMeasurementCookiesBestEffort } from '@/lib/analytics/measurementCookies';
import {
  onMeasurementConsentGrantedForPageViews,
  onMeasurementConsentRevokedForPageViews,
  resolveMeasurementPageTitle,
} from '@/lib/analytics/spaPageView';

type CookieConsentContextValue = {
  choice: CookieConsentChoice | null;
  setChoice: (choice: CookieConsentChoice) => void;
  preferencesOpen: boolean;
  openPreferences: () => void;
  closePreferences: () => void;
};

const CookieConsentContext = createContext<CookieConsentContextValue | null>(null);

export function CookieConsentProvider({ children }: { children: ReactNode }) {
  const [choice, setChoiceState] = useState<CookieConsentChoice | null>(() => readCookieConsentChoice());
  const [preferencesOpen, setPreferencesOpen] = useState(false);
  const { pathname, search } = useLocation();

  useEffect(() => {
    const stored = readCookieConsentChoice();
    if (stored) {
      setChoiceState(stored);
      applyCookieConsentChoice(stored);
    }
  }, []);

  const setChoice = useCallback(
    (next: CookieConsentChoice) => {
      const prior = choice;
      setChoiceState(next);
      applyCookieConsentChoice(next);
      const persisted = persistCookieConsentChoice(next);
      if (next === 'essential' && !persisted) {
        invalidateStoredCookieConsentBestEffort();
      }
      if (next === 'essential') {
        onMeasurementConsentRevokedForPageViews();
        if (shouldClearMeasurementCookiesOnEssential()) {
          clearThirdPartyMeasurementCookiesBestEffort();
        }
      }
      if (next === 'measurement' && prior !== 'measurement') {
        onMeasurementConsentGrantedForPageViews(pathname, search, resolveMeasurementPageTitle(pathname));
      }
      setPreferencesOpen(false);
    },
    [choice, pathname, search],
  );

  const value = useMemo(
    (): CookieConsentContextValue => ({
      choice,
      setChoice,
      preferencesOpen,
      openPreferences: () => setPreferencesOpen(true),
      closePreferences: () => setPreferencesOpen(false),
    }),
    [choice, preferencesOpen, setChoice],
  );

  return <CookieConsentContext.Provider value={value}>{children}</CookieConsentContext.Provider>;
}

export function useCookieConsent(): CookieConsentContextValue {
  const ctx = useContext(CookieConsentContext);
  if (!ctx) throw new Error('useCookieConsent requires CookieConsentProvider');
  return ctx;
}