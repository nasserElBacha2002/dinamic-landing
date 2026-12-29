import type { ComponentType } from 'react';

let loadedBelowFold: ComponentType | null = null;
let belowFoldPromise: Promise<typeof import('@/components/sections/homeBelowFold')> | null = null;

export function getLoadedHomeBelowFold(): ComponentType | null {
  return loadedBelowFold;
}

export function preloadHomeBelowFold() {
  belowFoldPromise ??= import('@/components/sections/homeBelowFold')
    .then((m) => {
      loadedBelowFold = m.HomeBelowFold;
      return m;
    })
    .catch((error: unknown) => {
      belowFoldPromise = null;
      throw error;
    });
  return belowFoldPromise;
}

if (typeof window !== 'undefined') {
  const path = window.location.pathname.replace(/\/$/, '') || '/';
  if (path === '/') {
    void preloadHomeBelowFold();
  }
}