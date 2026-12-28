import { BLOG_INDEX_LOC } from '@/content/blog/constants';
import { getPublishedBlogPosts } from '@/content/blog/registry';
import { absoluteUrl } from '@/seo/site';

export function getBlogSitemapLocs(): string[] {
  const locs = [absoluteUrl(BLOG_INDEX_LOC)];
  for (const post of getPublishedBlogPosts()) {
    locs.push(absoluteUrl(post.loc));
  }
  return locs;
}