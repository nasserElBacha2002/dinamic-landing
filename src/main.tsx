import { StrictMode } from 'react';
import { createRoot, hydrateRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import { activatePrerenderStaticFallback } from '@/bootstrap/prerenderStaticFallback';
import { AppProviders } from '@/AppProviders';
import { readCookieConsentChoice } from '@/lib/analytics/consent';
import { pushSpaPageView, resolveMeasurementPageTitle } from '@/lib/analytics/spaPageView';
import {
  markBelowFoldReloadAttempt,
  preloadHomeBelowFoldWithRetry,
  shouldAttemptBelowFoldReload,
} from '@/pages/homeBelowFoldPreload';
import '@mantine/core/styles.css';
import './styles/globals.css';

const rootElement = document.getElementById('root');
if (!rootElement) {
  throw new Error('Root element #root not found');
}
const rootEl: HTMLElement = rootElement;

function emitInitialSpaPageView(): void {
  const pathname = window.location.pathname || '/';
  const choice = readCookieConsentChoice();
  pushSpaPageView(
    pathname,
    window.location.search || '',
    resolveMeasurementPageTitle(pathname),
    choice === 'measurement',
  );
}

async function mountApp(): Promise<void> {
  const path = window.location.pathname.replace(/\/$/, '') || '/';
  const hasPrerenderedMarkup = rootEl.hasChildNodes();
  const storedConsent = readCookieConsentChoice();
  if (storedConsent === 'measurement') {
    emitInitialSpaPageView();
  }
  let canHydrateFullApp = true;

  if (path === '/') {
    const loaded = await preloadHomeBelowFoldWithRetry('direct-load');
    if (!loaded) {
      if (hasPrerenderedMarkup && shouldAttemptBelowFoldReload()) {
        markBelowFoldReloadAttempt();
        window.location.reload();
        return;
      }
      canHydrateFullApp = false;
    }
  }

  if (!canHydrateFullApp) {
    activatePrerenderStaticFallback();
    return;
  }

  if (storedConsent !== 'measurement') {
    emitInitialSpaPageView();
  }

  const { default: App } = await import('@/App');

  const tree = (
    <StrictMode>
      <BrowserRouter>
        <AppProviders>
          <App />
        </AppProviders>
      </BrowserRouter>
    </StrictMode>
  );

  if (hasPrerenderedMarkup) {
    hydrateRoot(rootEl, tree);
  } else {
    createRoot(rootEl).render(tree);
  }
}

void mountApp();