import { Box } from '@mantine/core';
import { useEffect } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import { scheduleIdleHomeBelowFoldPreload } from '@/navigation/scheduleIdleHomeBelowFoldPreload';
import { Footer } from '@/components/layout/Footer';
import { Header } from '@/components/layout/Header';
import { SpaPageViewTracker } from '@/components/analytics/SpaPageViewTracker';
import { ScrollToHash } from '@/components/navigation/ScrollToHash';

/**
 * Shared chrome for all public pages. Header/Footer live only here.
 */
export function SiteLayout() {
  const { pathname } = useLocation();

  useEffect(() => {
    const normalized = pathname.replace(/\/$/, '') || '/';
    if (normalized !== '/') {
      scheduleIdleHomeBelowFoldPreload();
    }
  }, [pathname]);

  return (
    <Box component="div" className="ds-bg-page" style={{ overflowX: 'hidden' }}>
      <ScrollToHash />
      <SpaPageViewTracker />
      <Header />
      <Box component="main">
        <Outlet />
      </Box>
      <Footer />
    </Box>
  );
}
