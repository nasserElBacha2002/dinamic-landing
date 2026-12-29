import { lazy, Suspense, useSyncExternalStore } from 'react';
import { HeroSection } from '@/components/sections/HeroSection';
import { BeforeEvaluation } from '@/components/sections/BeforeEvaluation';
import { ContactSection } from '@/components/sections/ContactSection';
import { HomeBelowFold as HomeBelowFoldSync } from '@/components/sections/homeBelowFold';
import { getRouteById } from '@/routes';
import { SeoHead } from '@/seo/SeoHead';
import { toPageSeo } from '@/seo/pageSeo';

const loadHomeBelowFold = () =>
  import('@/components/sections/homeBelowFold').then((m) => ({ default: m.HomeBelowFold }));

const HomeBelowFoldLazy = lazy(loadHomeBelowFold);

/** Precarga el chunk lazy antes de hidratar la home (SPA sin HTML estático). */
export function preloadHomeBelowFold(): Promise<void> {
  return loadHomeBelowFold().then(() => undefined);
}

function homeHasPrerenderedBelowFold(): boolean {
  return typeof document !== 'undefined' && Boolean(document.getElementById('servicios'));
}

function subscribeHomePrerender(): () => void {
  return () => undefined;
}

function HomeBelowFoldSlot() {
  const prerendered = useSyncExternalStore(
    subscribeHomePrerender,
    homeHasPrerenderedBelowFold,
    () => true,
  );
  if (prerendered) {
    return <HomeBelowFoldSync />;
  }
  return (
    <Suspense fallback={null}>
      <HomeBelowFoldLazy />
    </Suspense>
  );
}

const homeRoute = getRouteById('home');
if (!homeRoute) throw new Error('Home route missing from publishedRoutes');
const homePageSeo = toPageSeo(homeRoute);

export function HomePage() {
  return (
    <>
      <SeoHead seo={homePageSeo} />
      <HeroSection />
      <HomeBelowFoldSlot />
      <ContactSection homeContactActions beforeForm={<BeforeEvaluation />} />
    </>
  );
}