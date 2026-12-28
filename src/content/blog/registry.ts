import { blogPosts } from '@/content/blog/posts.generated';
import type { BlogPost } from '@/content/blog/types';

export function getPublishedBlogPosts(): readonly BlogPost[] {
  return blogPosts;
}

export function getPublishedBlogPostBySlug(slug: string): BlogPost | undefined {
  return blogPosts.find((p) => p.slug === slug);
}