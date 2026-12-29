import { renderToString } from 'react-dom/server';
import { StaticRouter } from 'react-router-dom';
import { AppProviders } from '@/AppProviders';
import App from '@/App';
import { preloadHomeBelowFold } from '@/pages/homeBelowFoldPreload';

const STREAMING_MARKERS = /\$RC\(|\$RB\.|hidden id="S:|"\$~"|<!--\/\$-->|renderToString&quot; which does not support Suspense/;

function assertStaticHtml(html: string, url: string): void {
  if (STREAMING_MARKERS.test(html)) {
    throw new Error(`SSR render(${url}): streaming relocation markers in HTML (use renderToString + preload)`);
  }
}

/**
 * SSR entry used only by scripts/prerender.ts (not shipped to the browser).
 */
export async function render(url: string): Promise<string> {
  const path = url.replace(/\/$/, '') || '/';
  if (path === '/') {
    await preloadHomeBelowFold();
  }
  let html: string;
  try {
    html = renderToString(
      <StaticRouter location={url}>
        <AppProviders>
          <App />
        </AppProviders>
      </StaticRouter>,
    );
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    throw new Error(`SSR render(${url}) failed: ${message}`, { cause: error });
  }
  assertStaticHtml(html, url);
  return html;
}
