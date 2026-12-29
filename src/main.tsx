import { StrictMode } from 'react';
import { createRoot, hydrateRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import { AppProviders } from '@/AppProviders';
import App from '@/App';
import { preloadHomeBelowFold } from '@/pages/HomePage';
import '@mantine/core/styles.css';
import './styles/globals.css';

const rootEl = document.getElementById('root');
if (!rootEl) {
  throw new Error('Root element #root not found');
}

const tree = (
  <StrictMode>
    <BrowserRouter>
      <AppProviders>
        <App />
      </AppProviders>
    </BrowserRouter>
  </StrictMode>
);

async function mountApp(): Promise<void> {
  const path = window.location.pathname.replace(/\/$/, '') || '/';
  const prerenderedHome = path === '/' && rootEl!.querySelector('#servicios');
  if (path === '/' && !prerenderedHome) {
    await preloadHomeBelowFold();
  }
  if (rootEl!.hasChildNodes()) {
    hydrateRoot(rootEl!, tree);
  } else {
    createRoot(rootEl!).render(tree);
  }
}

void mountApp();
