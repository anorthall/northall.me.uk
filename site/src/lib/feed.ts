import { loadPosts } from './content';

export type FeedItem = { title: string; link: string; date: string; summary: string };

export const escape = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/** Blog posts, newest first. */
export async function feedItems(base: string): Promise<FeedItem[]> {
  const posts = await loadPosts();
  return posts.map((p) => ({ title: p.title, link: `${base}/posts/${p.slug}/`, date: p.date, summary: p.summary }));
}
