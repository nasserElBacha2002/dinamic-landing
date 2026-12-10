import { StrictMode, type ComponentType } from 'react';
import { createRoot, hydrateRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import AppHome from '@/AppHome';
import { AppProviders } from '@/AppProviders';
import AppShell from '@/AppShell';
import '@mantine/core/styles.css';
import './styles/globals.css';

const rootEl = document.getElementById('root');
if (!rootEl) {
  throw new Error('Root element #root not found');
}

function isHomePath(): boolean {
  const p = window.location.pathname;
  return p === '/' || p === '';
}

const root = rootEl;

if (isHomePath()) {
  const tree = (
    <StrictMode>
      <BrowserRouter>
        <AppProviders>
          <AppHome />
        </AppProviders>
      </BrowserRouter>
    </StrictMode>
  );
  if (root.hasChildNodes()) {
    hydrateRoot(root, tree);
  } else {
    createRoot(root).render(tree);
  }
} else {
  void (async () => {
    const initialFullApp: ComponentType = (await import('@/AppFull')).default;
    const tree = (
      <StrictMode>
        <BrowserRouter>
          <AppProviders>
            <AppShell initialFullApp={initialFullApp} />
          </AppProviders>
        </BrowserRouter>
      </StrictMode>
    );
    if (root.hasChildNodes()) {
      hydrateRoot(root, tree);
    } else {
      createRoot(root).render(tree);
    }
  })();
}