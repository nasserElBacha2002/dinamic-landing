import { Box, Container, SimpleGrid, Stack, rem } from '@mantine/core';
import { MotionFadeIn } from '@/components/animations/MotionFadeIn';
import { motionDuration } from '@/components/animations/variants';
import { BenefitsList } from '@/components/page/BenefitsList';
import { ContentSections } from '@/components/page/ContentSections';
import { InteriorHero } from '@/components/page/InteriorHero';
import { PageFaq } from '@/components/page/PageFaq';
import { RelatedLinks } from '@/components/page/RelatedLinks';
import { StepsList } from '@/components/page/StepsList';
import { Breadcrumbs } from '@/components/navigation/Breadcrumbs';
import { CONTACT_WHATSAPP } from '@/lib/contactLinks';
import { ContactSection } from '@/components/sections/ContactSection';
import { LogoCard } from '@/components/ui/LogoCard';
import { SectionHeader } from '@/components/ui/SectionHeader';
import type { ServicePageContent } from '@/content/types';
import { clients } from '@/data/clients';
import type { PublishedRoute } from '@/routes';
import { SeoHead } from '@/seo/SeoHead';
import { buildUiBreadcrumbs, toPageSeo } from '@/seo/pageSeo';
import { contentMaxWidth } from '@/theme/theme';

const featuredClientNames = ['Carrefour', 'Farmacity'] as const;

type InventariosFisicosPageTemplateProps = {
  route: PublishedRoute;
  content: ServicePageContent;
};

export function InventariosFisicosPageTemplate({ route, content }: InventariosFisicosPageTemplateProps) {
  const seo = toPageSeo(route, content);
  const crumbs = buildUiBreadcrumbs(route);
  const featuredClients = clients.filter((c) =>
    (featuredClientNames as readonly string[]).includes(c.name),
  );

  return (
    <>
      <SeoHead seo={seo} />
      <Breadcrumbs items={crumbs} />
      <InteriorHero
        eyebrow={content.eyebrow}
        title={content.h1}
        summary={content.summary}
        primaryCta={{ label: 'Solicitá una evaluación', href: '#contacto' }}
        whatsappHref={CONTACT_WHATSAPP}
      />
      <Box component="div" py={{ base: 'xl', md: '3rem' }} className="ds-bg-page">
        <Container size="xl" px={{ base: 'md', md: 'xl' }} maw={contentMaxWidth}>
          <Stack gap={rem(48)}>
            <ContentSections sections={content.sections} />
            {content.benefits?.length ? <BenefitsList title="Qué incluye" benefits={content.benefits} /> : null}
            {content.steps?.length ? <StepsList title="Proceso" steps={content.steps} /> : null}
            <Box component="section" aria-label="Clientes">
              <MotionFadeIn direction="none" duration={motionDuration.base}>
                <SectionHeader
                  title="Clientes"
                  subtitle="Empresas de retail y farmacias que confían en nuestro servicio de inventarios físicos."
                />
              </MotionFadeIn>
              <SimpleGrid cols={{ base: 1, sm: 2 }} spacing="lg" mt="xl" maw={rem(520)}>
                {featuredClients.map((client) => (
                  <LogoCard key={client.name} client={client} />
                ))}
              </SimpleGrid>
            </Box>
            {content.faq?.length ? <PageFaq items={content.faq} /> : null}
            <RelatedLinks links={content.relatedLinks} />
          </Stack>
        </Container>
      </Box>
      <ContactSection
        showOfficeAddress={false}
        inventoryEvaluation
        localityPlaceholder="Ej.: Córdoba, Rosario, Mendoza"
      />
    </>
  );
}