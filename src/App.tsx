import { Suspense, lazy, useMemo, type ComponentType, type LazyExoticComponent } from 'react';
import { Route, Routes } from 'react-router-dom';
import { SiteLayout } from '@/layouts/SiteLayout';
import { clientRouteLoaders } from '@/routes/clientRouteLoaders';
import { publishedRoutes, type RouteId } from '@/routes';

const lazyByRouteId = new Map<RouteId, LazyExoticComponent<ComponentType>>();

function lazyPage(id: RouteId): LazyExoticComponent<ComponentType> {
  const existing = lazyByRouteId.get(id);
  if (existing) return existing;
  const next = lazy(clientRouteLoaders[id]);
  lazyByRouteId.set(id, next);
  return next;
}

const LazyNotFoundPage = lazy(() => import('@/pages/NotFoundPage').then((m) => ({ default: m.NotFoundPage })));

function PublishedRouteElement({ id }: { id: RouteId }) {
  const Page = useMemo(() => lazyPage(id), [id]);
  return (
    <Suspense fallback={null}>
      <Page />
    </Suspense>
  );
}

/**
 * Public routes are driven by `publishedRoutes` in src/routes.ts.
 * Interior pages load in async chunks — smaller home first paint (DIN-519).
 */
export default function App() {
  return (
    <Routes>
      <Route element={<SiteLayout />}>
        {publishedRoutes.map((route) => (
          <Route key={route.id} path={route.path} element={<PublishedRouteElement id={route.id} />} />
        ))}
        <Route
          path="*"
          element={
            <Suspense fallback={null}>
              <LazyNotFoundPage />
            </Suspense>
          }
        />
      </Route>
    </Routes>
  );
}