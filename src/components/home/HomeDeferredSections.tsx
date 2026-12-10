import { ClientsSection } from '@/components/sections/ClientsSection';
import { ContactSection } from '@/components/sections/ContactSection';
import { CtaSection } from '@/components/sections/CtaSection';
import { ExplorePagesSection } from '@/components/sections/ExplorePagesSection';

/** Below-the-fold home sections in a separate async chunk (DIN-519). */
export function HomeDeferredSections() {
  return (
    <>
      <ClientsSection />
      <ExplorePagesSection />
      <CtaSection />
      <ContactSection />
    </>
  );
}