import type { ComponentType } from 'react';

let loadedBelowFold: ComponentType | null = null;
let belowFoldPromise: Promise<typeof import('@/components/sections/homeBelowFold')> | null = null;

export function getLoadedHomeBelowFold(): ComponentType | null {
  return loadedBelowFold;
}

function reportPreloadFailure(error: unknown, context: string): void {
  console.error(`[dinamic] preloadHomeBelowFold failed (${context})`, error);
}

export function preloadHomeBelowFold(context = 'unknown') {
  belowFoldPromise ??= import('@/components/sections/homeBelowFold')
    .then((m) => {
      loadedBelowFold = m.HomeBelowFold;
      return m;
    })
    .catch((error: unknown) => {
      belowFoldPromise = null;
      reportPreloadFailure(error, context);
      throw error;
    });
  return belowFoldPromise;
}

if (typeof window !== 'undefined') {
  const path = window.location.pathname.replace(/\/$/, '') || '/';
  if (path === '/') {
    void preloadHomeBelowFold('document').catch(() => {
      // main.tsx decide si hidratar o conservar HTML estático.
    });
  }
}
