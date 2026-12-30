import { useEffect, useRef, useState } from 'react';
import { type Location, useLocation } from 'react-router-dom';
import { getLoadedHomeBelowFold, preloadHomeBelowFold } from '@/pages/homeBelowFoldPreload';

function isHomePath(pathname: string): boolean {
  const normalized = pathname.replace(/\/$/, '') || '/';
  return normalized === '/';
}

/**
 * Evita renderizar la home sin below-fold en navegación SPA (CLS en #contacto).
 * La URL puede avanzar a `/` mientras el outlet sigue mostrando la página anterior.
 */
export function useDeferredHomeLocation(): Location {
  const location = useLocation();
  const [renderLocation, setRenderLocation] = useState(location);
  const pendingNavigation = useRef<Location | null>(null);
  const preloadInFlight = useRef(false);

  useEffect(() => {
    if (location.key === renderLocation.key) return;

    const navigatingToHome = isHomePath(location.pathname);
    const renderedIsHome = isHomePath(renderLocation.pathname);

    if (navigatingToHome && !renderedIsHome && !getLoadedHomeBelowFold()) {
      pendingNavigation.current = location;
      if (preloadInFlight.current) return;
      preloadInFlight.current = true;
      void preloadHomeBelowFold('spa-navigation')
        .then(() => {
          const pending = pendingNavigation.current;
          if (pending) {
            setRenderLocation(pending);
            pendingNavigation.current = null;
          }
        })
        .catch(() => {
          pendingNavigation.current = null;
        })
        .finally(() => {
          preloadInFlight.current = false;
        });
      return;
    }

    pendingNavigation.current = null;
    setRenderLocation(location);
  }, [location, renderLocation]);

  return renderLocation;
}