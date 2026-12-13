import { getCollection } from 'astro:content';
import type { APIRoute } from 'astro';

/** Every page on the site: home, posts, standalone pages and events that have a page. */
export const GET: APIRoute = async ({ site }) => {
  const [posts, pages, events] = await Promise.all([
    getCollection('posts', (p) => !p.data.draft),
    getCollection('pages'),
    getCollection('events', (e) => Boolean(e.body?.trim() || e.data.video)),
  ]);
  const paths = ['/', ...posts.map((p) => `/posts/${p.id}/`), ...pages.map((p) => `/${p.id}/`), ...events.map((e) => `/events/${e.id}/`)];
  const urls = paths.map((p) => `  <url><loc>${new URL(p, site)}</loc></url>`).join('\n');
  return new Response(`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`, {
    headers: { 'Content-Type': 'application/xml' },
  });
};
