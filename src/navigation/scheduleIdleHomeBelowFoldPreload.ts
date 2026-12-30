import { getLoadedHomeBelowFold, preloadHomeBelowFold } from '@/pages/homeBelowFoldPreload';

/** Precarga el chunk de home en tiempo libre desde otras rutas (reduce espera al volver a `/`). */
export function scheduleIdleHomeBelowFoldPreload(): void {
  if (typeof window === 'undefined' || getLoadedHomeBelowFold()) return;

  const run = (): void => {
    void preloadHomeBelowFold('idle').catch(() => {
      // El error ya se registra en preloadHomeBelowFold.
    });
  };

  if (typeof requestIdleCallback === 'function') {
    requestIdleCallback(run, { timeout: 4_000 });
  } else {
    setTimeout(run, 1_500);
  }
}
