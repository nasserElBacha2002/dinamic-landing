import { createElement } from 'react';
import { Route, Routes } from 'react-router-dom';
import { SiteLayout } from '@/layouts/SiteLayout';
import { NotFoundPage, ssrPageByRouteId } from '@/routes/ssrPageByRouteId';
import { publishedRoutes } from '@/routes';

/** Full client router for non-home URLs (hydration matches prerendered interior pages). */
export default function AppFull() {
  return (
    <Routes>
      <Route element={<SiteLayout />}>
        {publishedRoutes.map((route) => (
          <Route key={route.id} path={route.path} element={createElement(ssrPageByRouteId[route.id])} />
        ))}
        <Route path="*" element={<NotFoundPage />} />
      </Route>
    </Routes>
  );
}