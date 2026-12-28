import { BlogArticle } from '@/components/blog/BlogArticle';
import { Breadcrumbs } from '@/components/navigation/Breadcrumbs';
import { InteriorHero } from '@/components/page/InteriorHero';
import { PageCta } from '@/components/page/PageCta';
import { BLOG_INDEX_LOC } from '@/content/blog/constants';
import { getPublishedBlogPostBySlug } from '@/content/blog/registry';
import { buildBlogPostPageSeo } from '@/content/blog/seo';
import type { CallToAction } from '@/content/types';
import { NotFoundPage } from '@/pages/NotFoundPage';
import { Box, Container } from '@mantine/core';
import { SeoHead } from '@/seo/SeoHead';
import { contentMaxWidth } from '@/theme/theme';
import { useParams } from 'react-router-dom';

const blogPostCta: CallToAction = {
  title: '¿Querés alinear el inventario con tu operación?',
  description:
    'Solicitá una evaluación de inventario: revisamos alcance, ubicaciones y volumen para proponer un plan de conteo con trazabilidad.',
  primaryLabel: 'Solicitar evaluación de inventario',
  primaryTo: '/#contacto',
  secondaryLabel: 'Ver servicios',
  secondaryTo: '/servicios/',
};

export function BlogPostPage() {
  const { slug } = useParams<{ slug: string }>();
  const post = slug ? getPublishedBlogPostBySlug(slug) : undefined;
  if (!post) {
    return <NotFoundPage />;
  }

  const seo = buildBlogPostPageSeo(post);
  const crumbs = [
    { label: 'Inicio', to: '/' },
    { label: 'Blog', to: BLOG_INDEX_LOC },
    { label: post.title },
  ];

  return (
    <>
      <SeoHead seo={seo} />
      <Breadcrumbs items={crumbs} />
      <InteriorHero title={post.title} summary={post.summary} />
      <Box component="div" py={{ base: 'xl', md: '3rem' }} className="ds-bg-page">
        <Container size="md" px={{ base: 'md', md: 'xl' }} maw={contentMaxWidth}>
          <BlogArticle post={post} />
        </Container>
      </Box>
      <PageCta cta={blogPostCta} useCtaPrimaryLabel />
    </>
  );
}