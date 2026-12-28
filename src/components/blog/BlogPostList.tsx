import type { BlogPost } from '@/content/blog/types';
import { Anchor, SimpleGrid, Stack, Text, rem } from '@mantine/core';
import { Link } from 'react-router-dom';

type BlogPostListProps = {
  posts: readonly BlogPost[];
};

function formatDate(iso: string): string {
  const [y, m, d] = iso.split('-').map(Number);
  const date = new Date(Date.UTC(y, m - 1, d));
  return new Intl.DateTimeFormat('es-AR', { dateStyle: 'long', timeZone: 'UTC' }).format(date);
}

export function BlogPostList({ posts }: BlogPostListProps) {
  return (
    <SimpleGrid cols={{ base: 1, md: 2 }} spacing="xl" verticalSpacing="xl">
      {posts.map((post) => (
        <Stack
          key={post.slug}
          gap="sm"
          component="article"
          p="lg"
          style={{ border: '1px solid #e8eaed', borderRadius: rem(12), background: '#ffffff' }}
        >
          <Text component="time" dateTime={post.publishedAt} size="sm" c="dimmed" fw={600}>
            {formatDate(post.publishedAt)}
          </Text>
          <Anchor
            component={Link}
            to={post.loc}
            underline="never"
            className="ds-focus-ring"
            style={{ borderRadius: rem(4) }}
          >
            <Text
              component="h2"
              fz={{ base: rem(22), md: rem(24) }}
              fw={800}
              c="gray.9"
              lh={1.2}
              style={{ fontFamily: 'Plus Jakarta Sans, Inter, sans-serif' }}
            >
              {post.title}
            </Text>
          </Anchor>
          <Text c="dimmed" fw={500} lh={1.7}>
            {post.summary}
          </Text>
          <Anchor component={Link} to={post.loc} fw={700} c="brand.6" className="ds-focus-ring">
            Leer artículo
          </Anchor>
        </Stack>
      ))}
    </SimpleGrid>
  );
}