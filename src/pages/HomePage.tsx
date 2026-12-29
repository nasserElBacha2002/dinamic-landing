import { lazy, Suspense, type ReactNode } from 'react';
import { HeroSection } from '@/components/sections/HeroSection';
import { BeforeEvaluation } from '@/components/sections/BeforeEvaluation';
import { ContactSection } from '@/components/sections/ContactSection';
import { getRouteById } from '@/routes';
import { SeoHead } from '@/seo/SeoHead';
import { toPageSeo } from '@/seo/pageSeo';

const AboutSection = lazy(() =>
  import('@/components/sections/AboutSection').then((m) => ({ default: m.AboutSection })),
);
const ServicesMapSection = lazy(() =>
  import('@/components/sections/ServicesMapSection').then((m) => ({ default: m.ServicesMapSection })),
);
const IndustriesSection = lazy(() =>
  import('@/components/sections/IndustriesSection').then((m) => ({ default: m.IndustriesSection })),
);
const MethodologySection = lazy(() =>
  import('@/components/sections/MethodologySection').then((m) => ({ default: m.MethodologySection })),
);
const ClientsSection = lazy(() =>
  import('@/components/sections/ClientsSection').then((m) => ({ default: m.ClientsSection })),
);
const TechnologyComplementSection = lazy(() =>
  import('@/components/sections/TechnologyComplementSection').then((m) => ({
    default: m.TechnologyComplementSection,
  })),
);
const CtaSection = lazy(() => import('@/components/sections/CtaSection').then((m) => ({ default: m.CtaSection })));

const homeRoute = getRouteById('home');
if (!homeRoute) throw new Error('Home route missing from publishedRoutes');
const homePageSeo = toPageSeo(homeRoute);

function LazySection({ children }: { children: ReactNode }) {
  return <Suspense fallback={null}>{children}</Suspense>;
}

export function HomePage() {
  return (
    <>
      <SeoHead seo={homePageSeo} />
      <HeroSection />
      <LazySection>
        <AboutSection />
      </LazySection>
      <LazySection>
        <ServicesMapSection />
      </LazySection>
      <LazySection>
        <IndustriesSection />
      </LazySection>
      <LazySection>
        <MethodologySection />
      </LazySection>
      <LazySection>
        <ClientsSection />
      </LazySection>
      <LazySection>
        <TechnologyComplementSection />
      </LazySection>
      <LazySection>
        <CtaSection />
      </LazySection>
      <ContactSection homeContactActions beforeForm={<BeforeEvaluation />} />
    </>
  );
}