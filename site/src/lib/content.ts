import { getCollection } from 'astro:content';
import { classify, type EventInput, type PostInput } from './timeline';

/** Build date, in UTC. The timeline's top is "today" when the site was last built. */
export const TODAY = new Date().toISOString().slice(0, 10);

export async function loadPosts(): Promise<PostInput[]> {
  const posts = await getCollection('posts', (p) => !p.data.draft);
  return posts
    .map((p) => ({ slug: p.id, title: p.data.title, date: p.data.date, summary: p.data.summary, banner: p.data.banner }))
    .sort((a, b) => b.date.localeCompare(a.date));
}

export async function loadEvents(): Promise<EventInput[]> {
  const events = await getCollection('events');
  return events.map((e) => ({ slug: e.id, ...e.data, hasPage: Boolean(e.body?.trim()), linked: Boolean(e.body?.trim() || e.data.video) }));
}

export async function loadTimeline() {
  const [events, posts] = await Promise.all([loadEvents(), loadPosts()]);
  const classified = classify(events, TODAY);
  const first = [...events.map((e) => e.start), ...posts.map((p) => p.date)].sort()[0];
  return { events, posts, classified, first };
}

/** Everything else on the timeline that overlaps an event's dates, newest first. */
export function meanwhile(event: EventInput, events: EventInput[], posts: PostInput[]) {
  const end = event.end ?? TODAY;
  const overlaps = (s: string, e: string) => s <= end && e >= event.start;
  return [
    ...events
      .filter((o) => o.slug !== event.slug && overlaps(o.start, o.end ?? (o.ongoing ? TODAY : o.start)))
      .map((o) => ({ href: o.linked ? `/events/${o.slug}/` : o.url, title: o.title, kind: o.kind as string, date: o.start })),
    ...posts.filter((p) => overlaps(p.date, p.date)).map((p) => ({ href: `/posts/${p.slug}/`, title: p.title, kind: 'post', date: p.date })),
  ].sort((a, b) => b.date.localeCompare(a.date));
}
