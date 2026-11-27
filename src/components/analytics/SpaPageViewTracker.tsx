import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { useCookieConsent } from '@/components/consent/CookieConsentContext';
import { pushSpaPageView } from '@/lib/analytics/spaPageView';

/** No reacciona a `hash` — anclas tipo `/#contacto` no generan page views adicionales. */
export function SpaPageViewTracker() {
  const { pathname, search } = useLocation();
  const { choice } = useCookieConsent();

  useEffect(() => {
    if (choice !== 'measurement') return;
    pushSpaPageView(pathname, search, document.title);
  }, [pathname, search, choice]);

  return null;
}