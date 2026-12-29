import { AboutSection } from '@/components/sections/AboutSection';
import { ClientsSection } from '@/components/sections/ClientsSection';
import { CtaSection } from '@/components/sections/CtaSection';
import { IndustriesSection } from '@/components/sections/IndustriesSection';
import { MethodologySection } from '@/components/sections/MethodologySection';
import { ServicesMapSection } from '@/components/sections/ServicesMapSection';
import { TechnologyComplementSection } from '@/components/sections/TechnologyComplementSection';

/** Un solo chunk lazy para below-the-fold en home (DIN-692). */
export function HomeBelowFold() {
  return (
    <>
      <AboutSection />
      <ServicesMapSection />
      <IndustriesSection />
      <MethodologySection />
      <ClientsSection />
      <TechnologyComplementSection />
      <CtaSection />
    </>
  );
}
