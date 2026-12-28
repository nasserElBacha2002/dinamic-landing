import '@/styles/blog-prose.css';
import type { BlogPost } from '@/content/blog/types';
import { Box, Image, Stack, rem } from '@mantine/core';

type BlogArticleProps = {
  post: BlogPost;
};

export function BlogArticle({ post }: BlogArticleProps) {
  return (
    <Stack gap="xl" component="article">
      {post.heroImage ? (
        <Box style={{ borderRadius: rem(12), overflow: 'hidden', border: '1px solid #e8eaed' }}>
          <Image
            src={post.heroImage}
            alt={post.heroImageAlt ?? ''}
            fit="cover"
            mah={420}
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