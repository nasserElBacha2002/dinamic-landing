import '@/styles/blog-prose.css';
import type { BlogPost } from '@/content/blog/types';
import { Box, Image, Stack, Text, rem } from '@mantine/core';

type BlogArticleProps = {
  post: BlogPost;
};

function formatPublicationDate(isoDate: string): string {
  const [y, m, d] = isoDate.split('-').map(Number);
  const date = new Date(Date.UTC(y, m - 1, d));
  return new Intl.DateTimeFormat('es-AR', {
    dateStyle: 'long',
    timeZone: 'UTC',
  }).format(date);
}

export function BlogArticle({ post }: BlogArticleProps) {
  return (
    <Stack gap="xl" component="article">
      <Text c="dimmed" size="sm" fw={500}>
        Publicado el {formatPublicationDate(post.publishedAt)}
        {post.updatedAt !== post.publishedAt ? ` · actualizado el ${formatPublicationDate(post.updatedAt)}` : ''}
      </Text>
      {post.heroImage ? (
        <Box
          style={{
            borderRadius: rem(12),
            overflow: 'hidden',
            border: '1px solid #e8eaed',
            background: '#f8f9fa',
          }}
        >
          <Image
            src={post.heroImage}
            alt={post.heroImageAlt ?? ''}
            fit="contain"
            mah={420}
            mih={120}
            w="100%"
          />
        </Box>
      ) : null}
      <Box
        className="ds-blog-prose"
        component="div"
        dangerouslySetInnerHTML={{ __html: post.bodyHtml }}
      />
    </Stack>
  );
}