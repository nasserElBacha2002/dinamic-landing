import { useEffect, useState, type ComponentType } from 'react';
import { useLocation } from 'react-router-dom';
import AppHome from '@/AppHome';

function isHomePath(pathname: string): boolean {
  return pathname === '/' || pathname === '';
}

type AppShellProps = {
  /** Set when main.tsx preloaded AppFull for a non-home URL before hydration. */
  initialFullApp?: ComponentType | null;
};

/**
 * Home first paint loads AppHome only; other routes use AppFull without React.lazy
 * on the initial document (hydration must match prerendered interior HTML).
 */
export default function AppShell({ initialFullApp = null }: AppShellProps) {
  const { pathname } = useLocation();
  const needsFull = !isHomePath(pathname);
  const [FullApp, setFullApp] = useState<ComponentType | null>(initialFullApp);

  useEffect(() => {
    if (!needsFull) return;
    if (FullApp) return;
    let active = true;
    import('@/AppFull').then((m) => {
      if (active) setFullApp(() => m.default);
    });
    return () => {
      active = false;
    };
  }, [needsFull, FullApp]);

  if (needsFull) {
    if (!FullApp) return null;
    return <FullApp />;
  }

  return <AppHome />;
}