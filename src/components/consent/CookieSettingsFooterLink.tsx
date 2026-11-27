import { Anchor, rem } from '@mantine/core';
import { useCookieConsent } from '@/components/consent/CookieConsentContext';
import { isGtmEnabled } from '@/lib/analytics/gtm';

export function CookieSettingsFooterLink() {
  const { openPreferences } = useCookieConsent();
  if (!isGtmEnabled()) return null;

  return (
    <Anchor
      component="button"
      type="button"
      fz="sm"
      c="dimmed"
      fw={600}
      underline="hover"
      className="ds-focus-ring"
      style={{ borderRadius: rem(4), background: 'none', border: 'none', padding: 0, cursor: 'pointer' }}
      onClick={openPreferences}
    >
      Configuración de cookies
    </Anchor>
  );
}