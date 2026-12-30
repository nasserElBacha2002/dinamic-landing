import type { ComponentType } from 'react';

let loadedBelowFold: ComponentType | null = null;
let belowFoldPromise: Promise<typeof import('@/components/sections/homeBelowFold')> | null = null;

const RELOAD_SESSION_KEY = 'ds_home_below_fold_reload_v1';

export function getLoadedHomeBelowFold(): ComponentType | null {
  return loadedBelowFold;
}

export function resetHomeBelowFoldPreload(): void {
  belowFoldPromise = null;
}

export function clearBelowFoldReloadMarker(): void {
  if (typeof sessionStorage === 'undefined') return;
  sessionStorage.removeItem(RELOAD_SESSION_KEY);
}

export function shouldAttemptBelowFoldReload(): boolean {
  if (typeof sessionStorage === 'undefined') return true;
  return !sessionStorage.getItem(RELOAD_SESSION_KEY);
}

export function markBelowFoldReloadAttempt(): void {
  if (typeof sessionStorage === 'undefined') return;
  sessionStorage.setItem(RELOAD_SESSION_KEY, '1');
}

function reportPreloadFailure(error: unknown, context: string): void {
  console.error(`[dinamic] preloadHomeBelowFold failed (${context})`, error);
}

export function preloadHomeBelowFold(context = 'unknown') {
  belowFoldPromise ??= import('@/components/sections/homeBelowFold')
    .then((m) => {
      loadedBelowFold = m.HomeBelowFold;
      clearBelowFoldReloadMarker();
      return m;
    })
    .catch((error: unknown) => {
      belowFoldPromise = null;
      reportPreloadFailure(error, context);
      throw error;
    });
  return belowFoldPromise;
}

export async function preloadHomeBelowFoldWithRetry(context: string): Promise<boolean> {
  try {
    await preloadHomeBelowFold(context);
    return true;
  } catch {
    resetHomeBelowFoldPreload();
    try {
      await preloadHomeBelowFold(`${context}-retry`);
      return true;
    } catch {
      return false;
    }
  }
}

if (typeof window !== 'undefined') {
  const path = window.location.pathname.replace(/\/$/, '') || '/';
  if (path === '/') {
    void preloadHomeBelowFold('document').catch(() => {
      // main.tsx define hidratación o recuperación estática.
    });
  }
}