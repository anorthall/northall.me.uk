import { loadEvents, loadPosts, TODAY } from './content';

export type FeedItem = { title: string; link: string; id: string; date: string; summary: string; category: string };

export const escape = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

const KINDS: Record<string, string> = { work: 'Work', conference: 'Conference', trip: 'Trip', project: 'Project', community: 'Community' };

/** Posts and timeline events, newest first. An event links to its page if it has one, else its website. */
export async function feedItems(base: string): Promise<FeedItem[]> {
  const [posts, events] = await Promise.all([loadPosts(), loadEvents()]);
  return [
    ...posts.map((p) => ({ title: p.title, link: `${base}/posts/${p.slug}/`, id: `${base}/posts/${p.slug}/`, date: p.date, summary: p.summary, category: 'Post' })),
    ...events
      .filter((e) => e.start <= TODAY)
      .map((e) => ({
        title: e.title,
        link: e.linked ? `${base}/events/${e.slug}/` : (e.url ?? `${base}/`),
        id: `${base}/events/${e.slug}/`,
        date: e.start,
        summary: e.summary ?? '',
        category: KINDS[e.kind] ?? 'Event',
      })),
  ].sort((a, b) => b.date.localeCompare(a.date));
}
