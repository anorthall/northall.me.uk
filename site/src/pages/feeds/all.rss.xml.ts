import type { APIRoute } from 'astro';
import { escape, feedItems } from '../../lib/feed';

// RSS 2.0 alongside the Atom feed, for readers that prefer it. Posts and timeline events.
const rfc822 = (date: string) => new Date(`${date}T00:00:00Z`).toUTCString();

export const GET: APIRoute = async ({ site }) => {
  const base = site!.toString().replace(/\/$/, '');
  const items = await feedItems(base);
  const entries = items
    .map(
      (i) => `    <item>
      <title>${escape(i.title)}</title>
      <link>${escape(i.link)}</link>
      <guid isPermaLink="false">${escape(i.id)}</guid>
      <pubDate>${rfc822(i.date)}</pubDate>
      <category>${escape(i.category)}</category>
      <description>${escape(i.summary)}</description>
    </item>`,
    )
    .join('\n');
  const body = `<?xml version="1.0" encoding="utf-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
  <channel>
    <title>Andrew Northall</title>
    <link>${base}/</link>
    <description>Posts and timeline events from Andrew Northall.</description>
    <language>en-gb</language>
    <atom:link href="${base}/feeds/all.rss.xml" rel="self" type="application/rss+xml"/>
    <lastBuildDate>${rfc822(items[0]?.date ?? '2022-01-01')}</lastBuildDate>
${entries}
  </channel>
</rss>
`;
  return new Response(body, { headers: { 'Content-Type': 'application/rss+xml; charset=utf-8' } });
};
