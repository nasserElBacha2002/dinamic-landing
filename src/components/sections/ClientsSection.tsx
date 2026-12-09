import { Box, Container, SimpleGrid, Text, rem } from '@mantine/core';
import { MotionFadeIn } from '@/components/animations/MotionFadeIn';
import { MotionStagger } from '@/components/animations/MotionStagger';
import { motionDuration } from '@/components/animations/variants';
import { CLIENTS_HOME_CITABLE_TEXT, CLIENTS_HOME_SUBTITLE, clients } from '@/data/clients';
import { LogoCard } from '@/components/ui/LogoCard';
import { SectionHeader } from '@/components/ui/SectionHeader';
import { contentMaxWidth } from '@/theme/theme';

export function ClientsSection() {
  return (
    <Box component="section" id="clientes" py={{ base: '4rem', md: '6rem' }} className="ds-bg-clients">
      <Container size="xl" px={{ base: 'md', md: 'xl' }} maw={contentMaxWidth}>
        <MotionFadeIn direction="none" duration={motionDuration.base}>
          <SectionHeader
            align="center"
            title="Empresas que confían en nosotros"
            subtitle={CLIENTS_HOME_SUBTITLE}
          />
        </MotionFadeIn>

        <SimpleGrid cols={{ base: 2, sm: 3, lg: 5 }} spacing={{ base: 'md', md: 'lg' }} mt={{ base: 'xl', md: '3rem' }}>
          <MotionStagger staggerDelay={0.06}>
            {clients.map((c) => (
              <LogoCard key={c.name} client={c} />
            ))}
          </MotionStagger>
        </SimpleGrid>

        <Text
          id="clientes-nombres"
          component="p"
          mt={{ base: 'xl', md: '2rem' }}
          fz="md"
          fw={500}
          c="gray.8"
          maw={rem(900)}
          mx="auto"
          ta="center"
          lh={1.6}
        >
          {CLIENTS_HOME_CITABLE_TEXT}
        </Text>
      </Container>
    </Box>
  );
}
