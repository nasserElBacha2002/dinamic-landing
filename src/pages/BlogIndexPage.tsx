import { BlogEmptyState } from '@/components/blog/BlogEmptyState';
import { BlogPostList } from '@/components/blog/BlogPostList';
import { Breadcrumbs } from '@/components/navigation/Breadcrumbs';
import { InteriorHero } from '@/components/page/InteriorHero';
import { BLOG_INDEX_SEO } from '@/content/blog/constants';
import { getPublishedBlogPosts } from '@/content/blog/registry';
import { buildBlogIndexPageSeo } from '@/content/blog/seo';
import { Box, Container, Stack, rem } from '@mantine/core';
import { SeoHead } from '@/seo/SeoHead';
import { contentMaxWidth } from '@/theme/theme';

const crumbs = [{ label: 'Inicio', to: '/' }, { label: 'Blog' }];
const published = getPublishedBlogPosts();
const seo = buildBlogIndexPageSeo(published);

export function BlogIndexPage() {
  return (
    <>
      <SeoHead seo={seo} />
      <Breadcrumbs items={crumbs} />
      <InteriorHero eyebrow="Dinamic Systems" title={BLOG_INDEX_SEO.h1} summary={BLOG_INDEX_SEO.summary} />
      <Box component="div" py={{ base: 'xl', md: '3rem' }} className="ds-bg-page">
        <Container size="xl" px={{ base: 'md', md: 'xl' }} maw={contentMaxWidth}>
          <Stack gap={rem(40)}>
            {published.length === 0 ? <BlogEmptyState /> : <BlogPostList posts={published} />}
          </Stack>
        </Container>
      </Box>
    </>
  );
}