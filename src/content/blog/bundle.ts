import type { BlogPost, ParsedBlogPost } from '@/content/blog/types';

export function toPublishedBundlePosts(posts: readonly ParsedBlogPost[]): BlogPost[] {
  return posts
    .filter((p) => p.status === 'published')
    .map(({ sourcePath: _sourcePath, status: _status, ...publicPost }) => publicPost);
}