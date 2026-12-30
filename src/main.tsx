import { StrictMode } from 'react';
import { createRoot, hydrateRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import { AppProviders } from '@/AppProviders';
import App from '@/App';
import { readCookieConsentChoice } from '@/lib/analytics/consent';
import { pushSpaPageView, resolveMeasurementPageTitle } from '@/lib/analytics/spaPageView';
import { preloadHomeBelowFold } from '@/pages/homeBelowFoldPreload';
import '@mantine/core/styles.css';
import './styles/globals.css';

const rootElement = document.getElementById('root');
if (!rootElement) {
  throw new Error('Root element #root not found');
}
const rootEl: HTMLElement = rootElement;

const tree = (
  <StrictMode>
    <BrowserRouter>
      <AppProviders>
        <App />
      </AppProviders>
    </BrowserRouter>
  </StrictMode>
);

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

emitInitialSpaPageView();

async function mountApp(): Promise<void> {
  const path = window.location.pathname.replace(/\/$/, '') || '/';
  const hasPrerenderedMarkup = rootEl.hasChildNodes();

  if (path === '/') {
    try {
      await preloadHomeBelowFold('direct-load');
    } catch {
      if (hasPrerenderedMarkup) {
        return;
      }
    }
  }

  await new Promise<void>((resolve) => {
    requestAnimationFrame(() => {
      resolve();
    });
  });

  if (hasPrerenderedMarkup) {
    hydrateRoot(rootEl, tree);
  } else {
    createRoot(rootEl).render(tree);
  }
}

void mountApp();
