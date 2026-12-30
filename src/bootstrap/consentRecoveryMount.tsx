import { createRoot } from 'react-dom/client';
import { MantineProvider } from '@mantine/core';
import { BrowserRouter } from 'react-router-dom';
import { CookieConsentBanner } from '@/components/consent/CookieConsentBanner';
import { CookieConsentProvider } from '@/components/consent/CookieConsentContext';
import { CookiePreferencesPanel } from '@/components/consent/CookiePreferencesPanel';
import { theme } from '@/theme/theme';

const MOUNT_ID = 'ds-consent-recovery-root';

export function mountConsentRecovery(): void {
  if (document.getElementById(MOUNT_ID)) return;
  const mount = document.createElement('div');
  mount.id = MOUNT_ID;
  document.body.appendChild(mount);
  createRoot(mount).render(
    <MantineProvider theme={theme} defaultColorScheme="light" forceColorScheme="light">
      <BrowserRouter>
        <CookieConsentProvider>
          <CookieConsentBanner immediateReveal />
          <CookiePreferencesPanel />
        </CookieConsentProvider>
      </BrowserRouter>
    </MantineProvider>,
  );
}