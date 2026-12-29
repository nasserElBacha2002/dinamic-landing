import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { usePrefersReducedMotion } from '@/components/animations/usePrefersReducedMotion';

/**
 * Scrolls to hash targets after client navigation (e.g. /#contacto from interior pages).
 * No-ops during SSR. Respects prefers-reduced-motion.
 */
export function ScrollToHash() {
  const location = useLocation();
  const reduced = usePrefersReducedMotion();

  useEffect(() => {
    if (typeof window === 'undefined') return;

    if (!location.hash) {
      window.scrollTo({ top: 0, left: 0, behavior: 'auto' });
      return;
    }

    const id = decodeURIComponent(location.hash.replace(/^#/, ''));
    const behavior = reduced ? 'auto' : 'smooth';
    const scrollToTarget = () => {
      const el = document.getElementById(id);
      if (!el) return;
      el.scrollIntoView({ behavior, block: 'start' });
    };
    scrollToTarget();
    const retryMs = reduced ? 120 : 450;
    const retry = window.setTimeout(scrollToTarget, retryMs);
    return () => window.clearTimeout(retry);
  }, [location.pathname, location.hash, location.key, reduced]);

  return null;
}
