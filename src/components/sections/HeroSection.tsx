import { Box, Container, Grid, Group, Text, rem } from '@mantine/core';
import {
  IconChartArcs,
  IconMapPin,
  IconRefresh,
  IconReportAnalytics,
} from '@tabler/icons-react';
import heroImage from '@/assets/images/hero.webp';
import heroImage400 from '@/assets/images/hero-400.webp';
import heroImage640 from '@/assets/images/hero-640.webp';
import heroImage960 from '@/assets/images/hero-960.webp';
import { usePrefersReducedMotion } from '@/components/animations/usePrefersReducedMotion';
import { BrandButton } from '@/components/ui/BrandButton';
import { MetricCard } from '@/components/ui/MetricCard';
import { wideMaxWidth, appHeaderHeightPx } from '@/theme/theme';
import heroClasses from '@/components/sections/HeroSection.module.css';
import { useMotionModule } from '@/lib/motion/useMotionModule';
import { motionEaseOut } from '@/components/animations/variants';

const metrics = [
  { title: 'Control por ubicación', icon: IconMapPin, accent: 'brand' as const },
  { title: 'Reconteos', icon: IconRefresh, accent: 'cyan' as const },
  { title: 'Trazabilidad de capturas', icon: IconChartArcs, accent: 'brand' as const },
  { title: 'Reportes por sector', icon: IconReportAnalytics, accent: 'cyan' as const },
];

export function HeroSection() {
  const reduced = usePrefersReducedMotion();
  const motionMod = useMotionModule();

  const heroImageShell = (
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
  );

  return (
    <Box
      component="section"
      id="inicio"
      className={heroClasses.heroRoot}
      pt={rem(appHeaderHeightPx)}
    >
      <Box className={heroClasses.heroBackground} aria-hidden>
        {motionMod && !reduced ? (
          <motionMod.motion.div
            className={heroClasses.heroImageMotion}
            initial={{ scale: 1.04 }}
            animate={{ scale: 1 }}
            transition={{ duration: 1.05, ease: motionEaseOut }}
            style={{ willChange: 'transform' }}
          >
            {heroImageShell}
          </motionMod.motion.div>
        ) : (
          <div className={heroClasses.heroImageMotion}>{heroImageShell}</div>
        )}
      </Box>
      <Box className={heroClasses.heroOverlay} aria-hidden />

      <Container
        className={heroClasses.heroContent}
        size="xl"
        w="100%"
        py={{ base: '3rem', md: '5rem' }}
        maw={wideMaxWidth}
        px={{ base: 'md', md: 'xl' }}
      >
        <Grid gutter={{ base: 'lg', lg: '3rem' }} align="center">
          <Grid.Col span={{ base: 12, lg: 7 }}>
            <Group gap="sm" mb="xl">
              <Box w={32} h={3} bg="brand.6" style={{ borderRadius: 2 }} />
              <Text tt="uppercase" fw={800} size="sm" c="dimmed" style={{ letterSpacing: '0.2em' }}>
                Inventarios físicos para empresas en Argentina
              </Text>
            </Group>
            <Text
              component="h1"
              fz={{ base: rem(36), sm: rem(48), md: rem(58) }}
              fw={800}
              lh={1.08}
              c="gray.9"
              mb="xl"
              style={{ fontFamily: 'Plus Jakarta Sans, Inter, sans-serif', letterSpacing: '-0.03em' }}
            >
              Inventarios físicos para depósitos, retail y operaciones logísticas
            </Text>
            <Text fz={{ base: 'md', md: 'xl' }} c="dimmed" maw={rem(640)} fw={500} lh={1.7} mb="xl">
              Dinamic Systems es una empresa argentina especializada en la planificación y ejecución de inventarios
              físicos. Realizamos conteos de mercadería, control por ubicación, reconteos y revisión de diferencias en
              depósitos, centros de distribución, locales y operaciones logísticas.
            </Text>
            <Group gap="lg" wrap="wrap">
              <BrandButton
                component="a"
                href="#contacto"
                size="lg"
                h={rem(56)}
                px="xl"
                fz="lg"
                className="ds-header-cta"
              >
                Solicitar evaluación de inventario
              </BrandButton>
              <BrandButton
                component="a"
                href="#servicios"
                variant="outline"
                color="cyan"
                size="lg"
                h={rem(56)}
                px="xl"
                fz="lg"
                className="ds-focus-ring"
                style={{ transition: 'transform 0.2s ease, box-shadow 0.2s ease' }}
              >
                Conocer nuestros servicios
              </BrandButton>
            </Group>
          </Grid.Col>
          <Grid.Col span={{ base: 12, lg: 5 }}>
            <Box className={heroClasses.heroMetricsShell}>
              <Grid gutter={{ base: 'sm', md: 'md' }}>
                {metrics.map((m) => (
                  <Grid.Col key={m.title} span={6}>
                    <div style={{ height: '100%', width: '100%', minWidth: 0 }}>
                      <MetricCard {...m} surface="hero" />
                    </div>
                  </Grid.Col>
                ))}
              </Grid>
            </Box>
          </Grid.Col>
        </Grid>
      </Container>
    </Box>
  );
}