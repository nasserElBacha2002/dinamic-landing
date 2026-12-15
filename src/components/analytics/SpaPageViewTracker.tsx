import { useEffect } from 'react';
import { captureAttribution } from '@/lib/analytics/attribution';
import { measureContactClick } from '@/lib/analytics/contactClickMeasurement';
import { useLocation } from 'react-router-dom';
import { useCookieConsent } from '@/components/consent/CookieConsentContext';
import { pushSpaPageView, resolveMeasurementPageTitle } from '@/lib/analytics/spaPageView';

/** No reacciona a `hash` — anclas tipo `/#contacto` no generan page views adicionales. */
export function SpaPageViewTracker() {
  const { pathname, search } = useLocation();
  const { choice } = useCookieConsent();

  useEffect(() => {
    document.addEventListener('click', measureContactClick, true);
    return () => document.removeEventListener('click', measureContactClick, true);
  }, []);

  useEffect(() => {
    captureAttribution(pathname, search);
    if (choice !== 'measurement') return;
    pushSpaPageView(pathname, search, resolveMeasurementPageTitle(pathname));
  }, [pathname, search, choice]);

  return null;
}