import type { ComponentType } from 'react';
import { HeroSection } from '@/components/sections/HeroSection';
import { BeforeEvaluation } from '@/components/sections/BeforeEvaluation';
import { ContactSection } from '@/components/sections/ContactSection';
import { getRouteById } from '@/routes';
import { SeoHead } from '@/seo/SeoHead';
import { toPageSeo } from '@/seo/pageSeo';
import { getLoadedHomeBelowFold } from '@/pages/homeBelowFoldPreload';

export { preloadHomeBelowFold } from '@/pages/homeBelowFoldPreload';

function HomeBelowFoldBoundary() {
  const Preloaded = getLoadedHomeBelowFold() as ComponentType | null;
  if (!Preloaded) return null;
  return <Preloaded />;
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
