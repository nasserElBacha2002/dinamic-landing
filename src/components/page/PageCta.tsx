import { EVALUATION_CTA_LABEL } from '@/content/evaluationCta';
import { Box, Container, Group, Stack, Text, rem } from '@mantine/core';
import { Link } from 'react-router-dom';
import { BrandButton } from '@/components/ui/BrandButton';
import type { CallToAction } from '@/content/types';
import { trackEvent } from '@/lib/analytics/events';
import { contentMaxWidth } from '@/theme/theme';

type PageCtaProps = {
  cta: CallToAction;
  /** When true, shows `cta.primaryLabel` even for `/#contacto` (blog article CTA). */
  useCtaPrimaryLabel?: boolean;
};

export function PageCta({ cta, useCtaPrimaryLabel = false }: PageCtaProps) {
  const primaryLabel =
    !useCtaPrimaryLabel && cta.primaryTo.endsWith('#contacto') ? EVALUATION_CTA_LABEL : cta.primaryLabel;
  const onPrimary = () => {
    trackEvent('service_cta_clicked', { label: cta.primaryLabel, to: cta.primaryTo });
  };

  return (
    <Box
      component="section"
      py={{ base: 'xl', md: '3rem' }}
      style={{ background: '#ffffff', borderTop: '1px solid #e8eaed' }}
      aria-labelledby="page-cta-heading"
    >
      <Container size="xl" px={{ base: 'md', md: 'xl' }} maw={contentMaxWidth}>
        <Stack gap="md" maw={rem(720)}>
          <Text
            id="page-cta-heading"
            component="h2"
            fz={{ base: rem(26), md: rem(32) }}
            fw={800}
            c="gray.9"
            style={{ fontFamily: 'Plus Jakarta Sans, Inter, sans-serif' }}
          >
            {cta.title}
          </Text>
          <Text c="dimmed" fw={500} lh={1.7}>
            {cta.description}
          </Text>
          <Group gap="md" mt="sm">
            {cta.primaryTo.includes('#') ? (
              <BrandButton component="a" href={cta.primaryTo} size="md" className="ds-header-cta" onClick={onPrimary}>
                {primaryLabel}
              </BrandButton>
            ) : (
              <BrandButton
                component={Link}
                to={cta.primaryTo}
                size="md"
                className="ds-header-cta"
                onClick={onPrimary}
              >
                {primaryLabel}
              </BrandButton>
            )}
            {cta.secondaryLabel && cta.secondaryTo ? (
              cta.secondaryTo.includes('#') ? (
                <BrandButton component="a" href={cta.secondaryTo} variant="outline" color="cyan" size="md">
                  {cta.secondaryTo.endsWith('#contacto') ? EVALUATION_CTA_LABEL : cta.secondaryLabel}
                </BrandButton>
              ) : (
                <BrandButton
                  component={Link}
                  to={cta.secondaryTo}
                  variant="outline"
                  color="cyan"
                  size="md"
                >
                  {cta.secondaryTo.endsWith('#contacto') ? EVALUATION_CTA_LABEL : cta.secondaryLabel}
                </BrandButton>
              )
            ) : null}
          </Group>
        </Stack>
      </Container>
    </Box>
  );
}
