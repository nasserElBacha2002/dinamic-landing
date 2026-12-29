import { lazy, Suspense, useState } from 'react';
import { HeroSection } from '@/components/sections/HeroSection';
import { BeforeEvaluation } from '@/components/sections/BeforeEvaluation';
import { ContactSection } from '@/components/sections/ContactSection';
import { getRouteById } from '@/routes';
import { SeoHead } from '@/seo/SeoHead';
import { toPageSeo } from '@/seo/pageSeo';
import { getLoadedHomeBelowFold, preloadHomeBelowFold } from '@/pages/homeBelowFoldPreload';

export { preloadHomeBelowFold } from '@/pages/homeBelowFoldPreload';

const LazyBelowFold = lazy(() => preloadHomeBelowFold().then((m) => ({ default: m.HomeBelowFold })));

function HomeBelowFoldBoundary() {
  const [Preloaded] = useState(() => getLoadedHomeBelowFold());
  if (Preloaded) return <Preloaded />;
  return (
    <Suspense fallback={null}>
      <LazyBelowFold />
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
      <HomeBelowFoldBoundary />
      <ContactSection homeContactActions beforeForm={<BeforeEvaluation />} />
    </>
  );
}