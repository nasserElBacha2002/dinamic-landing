import { BLOG_EMPTY_STATE } from '@/content/blog/constants';
import { Box, Container, Stack, Text, rem } from '@mantine/core';
import { BrandButton } from '@/components/ui/BrandButton';
import { contentMaxWidth } from '@/theme/theme';

export function BlogEmptyState() {
  return (
    <Box
      component="section"
      py={{ base: 'xl', md: '3rem' }}
      aria-labelledby="blog-empty-heading"
      style={{
        background: 'linear-gradient(180deg, #ffffff 0%, #f8f9fa 100%)',
        border: '1px solid #e8eaed',
        borderRadius: rem(16),
      }}
    >
      <Container size="md" px={{ base: 'md', md: 'xl' }} maw={contentMaxWidth}>
        <Stack gap="md" align="flex-start">
          <Text
            id="blog-empty-heading"
            component="h2"
            fz={{ base: rem(24), md: rem(28) }}
            fw={800}
            c="gray.9"
            style={{ fontFamily: 'Plus Jakarta Sans, Inter, sans-serif' }}
          >
            {BLOG_EMPTY_STATE.title}
          </Text>
          <Text c="dimmed" fw={500} lh={1.7} maw={rem(640)}>
            {BLOG_EMPTY_STATE.body}
          </Text>
          <BrandButton component="a" href={BLOG_EMPTY_STATE.ctaTo} size="md" className="ds-header-cta">
            {BLOG_EMPTY_STATE.ctaLabel}
          </BrandButton>
        </Stack>
      </Container>
    </Box>
  );
}