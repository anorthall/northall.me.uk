import type { APIRoute } from 'astro';
import { escape, feedItems } from '../../lib/feed';

// Same URL as the Pelican feed, so existing subscribers keep working. Posts and timeline events.
export const GET: APIRoute = async ({ site }) => {
  const base = site!.toString().replace(/\/$/, '');
  const items = await feedItems(base);
  const entries = items
    .map(
      (i) => `  <entry>
    <title>${escape(i.title)}</title>
    <link href="${escape(i.link)}" rel="alternate"/>
    <id>${escape(i.id)}</id>
    <published>${i.date}T00:00:00Z</published>
    <updated>${i.date}T00:00:00Z</updated>
    <category term="${escape(i.category)}"/>
    <summary>${escape(i.summary)}</summary>
  </entry>`,
    )
    .join('\n');
  const body = `<?xml version="1.0" encoding="utf-8"?>
<feed xmlns="http://www.w3.org/2005/Atom">
  <title>Andrew Northall</title>
  <link href="${base}/" rel="alternate"/>
  <link href="${base}/feeds/all.atom.xml" rel="self"/>
  <id>${base}/</id>
  <updated>${items[0]?.date ?? '2022-01-01'}T00:00:00Z</updated>
  <author><name>Andrew Northall</name></author>
${entries}
</feed>
`;
  return new Response(body, { headers: { 'Content-Type': 'application/atom+xml; charset=utf-8' } });
};
