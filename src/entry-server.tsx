import { renderToString } from 'react-dom/server';
import { StaticRouter } from 'react-router-dom';
import AppSsr from '@/App.ssr';
import { AppProviders } from '@/AppProviders';
import { assertPublishedRoutePages } from '@/routes/assertPublishedRoutePages';

assertPublishedRoutePages();

/**
 * SSR entry used only by scripts/prerender.ts (not shipped to the browser).
 */
export function render(url: string): string {
  return renderToString(
    <StaticRouter location={url}>
      <AppProviders>
        <AppSsr />
      </AppProviders>
    </StaticRouter>,
  );
}
