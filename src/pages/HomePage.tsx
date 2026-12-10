import { Suspense, lazy } from 'react';
import { HomeDeferredSections as HomeDeferredSectionsSync } from '@/components/home/HomeDeferredSections';
import { AboutSection } from '@/components/sections/AboutSection';
import { HeroSection } from '@/components/sections/HeroSection';
import { IndustriesSection } from '@/components/sections/IndustriesSection';
import { MethodologySection } from '@/components/sections/MethodologySection';
import { ServicesMapSection } from '@/components/sections/ServicesMapSection';
import { StockDifferencesSection } from '@/components/sections/StockDifferencesSection';
import { TechnologyComplementSection } from '@/components/sections/TechnologyComplementSection';
import { ValueSystemSection } from '@/components/sections/ValueSystemSection';
import { WarehouseIntentSection } from '@/components/sections/WarehouseIntentSection';
import { getRouteById } from '@/routes';
import { SeoHead } from '@/seo/SeoHead';
import { toPageSeo } from '@/seo/pageSeo';

const HomeDeferredSectionsClient = lazy(() =>
  import('@/components/home/HomeDeferredSections').then((m) => ({ default: m.HomeDeferredSections })),
);

const homeRoute = getRouteById('home');
if (!homeRoute) throw new Error('Home route missing from publishedRoutes');
const homePageSeo = toPageSeo(homeRoute);

const mainSections = (
  <>
    <HeroSection />
    <AboutSection />
    <ValueSystemSection />
    <ServicesMapSection />
    <IndustriesSection />
    <MethodologySection />
    <WarehouseIntentSection />
    <StockDifferencesSection />
    <TechnologyComplementSection />
  </>
);

export function HomePage() {
  return (
    <>
      <SeoHead seo={homePageSeo} />
      {mainSections}
      {import.meta.env.SSR ? (
        <HomeDeferredSectionsSync />
      ) : (
        <Suspense fallback={null}>
          <HomeDeferredSectionsClient />
        </Suspense>
      )}
    </>
  );
}