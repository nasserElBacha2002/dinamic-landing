import { lazy, Suspense } from 'react';
import { HeroSection } from '@/components/sections/HeroSection';
import { BeforeEvaluation } from '@/components/sections/BeforeEvaluation';
import { ContactSection } from '@/components/sections/ContactSection';
import { getRouteById } from '@/routes';
import { SeoHead } from '@/seo/SeoHead';
import { toPageSeo } from '@/seo/pageSeo';

const loadHomeBelowFold = () =>
  import('@/components/sections/homeBelowFold').then((m) => ({ default: m.HomeBelowFold }));

const HomeBelowFold = lazy(loadHomeBelowFold);

/** Precarga el chunk lazy antes de hidratar la home (evita CLS en #contacto). */
export function preloadHomeBelowFold(): Promise<void> {
  return loadHomeBelowFold().then(() => undefined);
}

const homeRoute = getRouteById('home');
if (!homeRoute) throw new Error('Home route missing from publishedRoutes');
const homePageSeo = toPageSeo(homeRoute);

export function HomePage() {
  return (
    <>
      <SeoHead seo={homePageSeo} />
      <HeroSection />
      <Suspense fallback={null}>
        <HomeBelowFold />
      </Suspense>
      <ContactSection homeContactActions beforeForm={<BeforeEvaluation />} />
    </>
  );
}
