import { interiorContentByRouteId } from '@/content/registry';
import { publishedRoutes } from '@/routes';

/** Build/SSR guard — keep out of the browser entry so interior content stays in async chunks. */
export function assertPublishedRoutePages(): void {
  for (const route of publishedRoutes) {
    if (route.pageType !== 'home' && !interiorContentByRouteId[route.id]) {
      throw new Error(`published route "${route.id}" missing content registry entry`);
    }
    if (route.pageType === 'service' && interiorContentByRouteId[route.id]?.kind !== 'service') {
      throw new Error(`route "${route.id}" expects service content`);
    }
    if (route.pageType === 'industry' && interiorContentByRouteId[route.id]?.kind !== 'industry') {
      throw new Error(`route "${route.id}" expects industry content`);
    }
    if (route.pageType === 'resource' && interiorContentByRouteId[route.id]?.kind !== 'resource') {
      throw new Error(`route "${route.id}" expects resource content`);
    }
    if (route.pageType === 'hub' && interiorContentByRouteId[route.id]?.kind !== 'hub') {
      throw new Error(`route "${route.id}" expects hub content`);
    }
  }
}