import { EVALUATION_CTA_LABEL } from '@/content/evaluationCta';
import { Anchor, Box, Container, Grid, Group, Text, rem } from '@mantine/core';
import {
  IconBrandWhatsapp,
  IconChartArcs,
  IconMapPin,
  IconRefresh,
  IconReportAnalytics,
} from '@tabler/icons-react';
import { motion } from 'framer-motion';
import heroImage from '@/assets/images/hero.webp';
import heroImage400 from '@/assets/images/hero-400.webp';
import heroImage640 from '@/assets/images/hero-640.webp';
import heroImage960 from '@/assets/images/hero-960.webp';
import { motionDuration, motionEaseOut } from '@/components/animations/variants';
import { usePrefersReducedMotion } from '@/components/animations/usePrefersReducedMotion';
import { BrandButton } from '@/components/ui/BrandButton';
import { MetricCard } from '@/components/ui/MetricCard';
import { CONTACT_PHONE, CONTACT_TEL, CONTACT_WHATSAPP } from '@/lib/contactLinks';
import { wideMaxWidth, appHeaderHeightPx } from '@/theme/theme';
import heroClasses from '@/components/sections/HeroSection.module.css';

const metrics = [
  { title: 'Control por ubicación', icon: IconMapPin, accent: 'brand' as const },
  { title: 'Reconteos', icon: IconRefresh, accent: 'cyan' as const },
  { title: 'Trazabilidad de capturas', icon: IconChartArcs, accent: 'brand' as const },
  { title: 'Reportes por sector', icon: IconReportAnalytics, accent: 'cyan' as const },
];

export function HeroSection() {
  const reduced = usePrefersReducedMotion();

  return (
    <Box
      component="section"
      id="inicio"
      className={heroClasses.heroRoot}
      pt={rem(appHeaderHeightPx)}
    >
      <Box className={heroClasses.heroBackground} aria-hidden>
        <motion.div
          className={heroClasses.heroImageMotion}
          initial={reduced ? false : { scale: 1.04 }}
          animate={{ scale: 1 }}
          transition={{ duration: reduced ? 0.15 : 1.05, ease: motionEaseOut }}
          style={{ willChange: reduced ? undefined : 'transform' }}
        >
          <img
            src={heroImage960}
            srcSet={`${heroImage400} 400w, ${heroImage640} 640w, ${heroImage960} 960w, ${heroImage} 1672w`}
            sizes="(max-width: 480px) 100vw, (max-width: 768px) 95vw, (max-width: 1200px) 80vw, 1200px"
            alt=""
            className={heroClasses.heroImg}
            draggable={false}
            width={1672}
            height={941}
            fetchPriority="high"
          />
        </motion.div>
      </Box>
      <Box className={heroClasses.heroOverlay} aria-hidden />

      <Container
        className={heroClasses.heroContent}
        size="xl"
        w="100%"
        py={{ base: '0.75rem', md: '3rem' }}
        maw={wideMaxWidth}
        px={{ base: 'md', md: 'xl' }}
      >
        <Grid gutter={{ base: 'lg', lg: '3rem' }} align="center">
          <Grid.Col span={{ base: 12, lg: 7 }}>
            <Group visibleFrom="sm" gap="sm" mb={{ base: 'xs', md: 'xl' }}>
              <Box w={32} h={3} bg="brand.6" style={{ borderRadius: 2 }} />
              <Text tt="uppercase" fw={800} size="sm" c="dimmed" style={{ letterSpacing: '0.2em' }}>
                Inventarios físicos para empresas en Argentina
              </Text>
            </Group>
            <Text
              component="h1"
              fz={{ base: rem(29), sm: rem(48), md: rem(58) }}
              fw={800}
              lh={1.08}
              c="gray.9"
              mb={{ base: 'xs', md: 'xl' }}
              style={{ fontFamily: 'Plus Jakarta Sans, Inter, sans-serif', letterSpacing: '-0.03em' }}
            >
              Inventarios físicos para depósitos, retail y operaciones logísticas
            </Text>
            <Text fz={{ base: 'md', md: 'xl' }} c="dimmed" maw={rem(640)} fw={500} lh={1.5} mb="sm">
              Somos Dinamic Systems, una empresa argentina de inventarios físicos. Planificamos y ejecutamos conteos,
              reconteos y revisiones de stock por ubicación.
            </Text>
            <Box className={heroClasses.heroActions}>
              <BrandButton
                component="a"
                href="#contacto"
                size="lg"
                h={{ base: rem(44), md: rem(56) }}
                classNames={{ label: heroClasses.heroActionLabel }}
                px={{ base: 'xs', sm: 'xl' }}
                fz={{ base: 'sm', sm: 'lg' }}
                className="ds-header-cta"
              >
                {EVALUATION_CTA_LABEL}
              </BrandButton>
              <BrandButton
                component="a"
                href={CONTACT_WHATSAPP}
                target="_blank"
                rel="noopener noreferrer"
                data-cta-location="hero"
                variant="outline"
                color="cyan"
                size="lg"
                h={{ base: rem(44), md: rem(56) }}
                classNames={{ label: heroClasses.heroActionLabel, section: heroClasses.heroActionIcon }}
                px={{ base: rem(8), sm: 'xl' }}
                fz={{ base: 'sm', sm: 'lg' }}
                className="ds-focus-ring"
                leftSection={<IconBrandWhatsapp size={16} aria-hidden />}
              >
                Consultá por WhatsApp
              </BrandButton>
            </Box>
            <Group mt="sm" gap="xs">
              <Anchor href={CONTACT_TEL} data-cta-location="hero" c="gray.9" fw={800} fz={{ base: 'sm', sm: 'md' }} underline="hover">
                {CONTACT_PHONE}
              </Anchor>
              <Anchor href="#servicios" c="gray.9" fw={600} fz={{ base: 'sm', sm: 'md' }} underline="hover">
                Conocer nuestros servicios
              </Anchor>
            </Group>
          </Grid.Col>
          <Grid.Col span={{ base: 12, lg: 5 }}>
            <Box className={heroClasses.heroMetricsShell}>
              <Grid gutter={{ base: 'sm', md: 'md' }}>
                {metrics.map((m, index) => {
                  const step = reduced ? 0.02 : 0.08;
                  return (
                    <Grid.Col key={m.title} span={6}>
                      <motion.div
                        initial={reduced ? { opacity: 1, y: 0 } : { opacity: 0, y: 16 }}
                        whileInView={{ opacity: 1, y: 0 }}
                        viewport={{ once: true, amount: 0.12 }}
                        transition={{
                          duration: reduced ? 0.15 : motionDuration.base,
                          delay: index * step,
                          ease: motionEaseOut,
                        }}
                        style={{ height: '100%', width: '100%', minWidth: 0 }}
                      >
                        <MetricCard {...m} surface="hero" />
                      </motion.div>
                    </Grid.Col>
                  );
                })}
              </Grid>
            </Box>
          </Grid.Col>
        </Grid>
      </Container>
    </Box>
  );
}
