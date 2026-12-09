import type { APIRoute } from 'astro';
import { loadPosts } from '../../lib/content';

// Same URL as the Pelican feed, so existing subscribers keep working.
const escape = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

export const GET: APIRoute = async ({ site }) => {
  const posts = await loadPosts();
  const base = site!.toString().replace(/\/$/, '');
  const entries = posts
    .map(
      (p) => `  <entry>
    <title>${escape(p.title)}</title>
    <link href="${base}/posts/${p.slug}/" rel="alternate"/>
    <id>${base}/posts/${p.slug}/</id>
    <published>${p.date}T00:00:00Z</published>
    <updated>${p.date}T00:00:00Z</updated>
    <summary>${escape(p.summary)}</summary>
  </entry>`,
    )
    .join('\n');
  const body = `<?xml version="1.0" encoding="utf-8"?>
<feed xmlns="http://www.w3.org/2005/Atom">
  <title>Andrew Northall</title>
  <link href="${base}/" rel="alternate"/>
  <link href="${base}/feeds/all.atom.xml" rel="self"/>
  <id>${base}/</id>
  <updated>${posts[0]?.date ?? '2022-01-01'}T00:00:00Z</updated>
  <author><name>Andrew Northall</name></author>
${entries}
</feed>
`;
  return new Response(body, { headers: { 'Content-Type': 'application/atom+xml; charset=utf-8' } });
};
