import { blogPosts } from '@/content/blog/posts.generated';
import type { BlogPost } from '@/content/blog/types';

export function getAllBlogPosts(): readonly BlogPost[] {
  return blogPosts;
}

export function getPublishedBlogPosts(): BlogPost[] {
  return blogPosts.filter((p) => p.status === 'published');
}

export function getPublishedBlogPostBySlug(slug: string): BlogPost | undefined {
  return blogPosts.find((p) => p.slug === slug && p.status === 'published');
}