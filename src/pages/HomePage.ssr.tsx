import { HeroSection } from '@/components/sections/HeroSection';
import { BeforeEvaluation } from '@/components/sections/BeforeEvaluation';
import { ContactSection } from '@/components/sections/ContactSection';
import { HomeBelowFold } from '@/components/sections/homeBelowFold';
import { getRouteById } from '@/routes';
import { SeoHead } from '@/seo/SeoHead';
import { toPageSeo } from '@/seo/pageSeo';

const homeRoute = getRouteById('home');
if (!homeRoute) throw new Error('Home route missing from publishedRoutes');
const homePageSeo = toPageSeo(homeRoute);

/** Home para prerender/SSR: below-the-fold síncrono (sin React.lazy). */
export function HomePage() {
  return (
    <>
      <SeoHead seo={homePageSeo} />
      <HeroSection />
      <HomeBelowFold />
      <ContactSection homeContactActions beforeForm={<BeforeEvaluation />} />
    </>
  );
}
