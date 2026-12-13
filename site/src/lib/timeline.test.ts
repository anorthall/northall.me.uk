import { describe, expect, it } from 'vitest';
import { BREAKPOINTS, classify, dateLabel, layout, type EventInput, type PostInput } from './timeline';

const TODAY = '2026-12-09';
const FIRST = '2018-10-01';
const ev = (slug: string, kind: EventInput['kind'], start: string, end?: string, ongoing = false): EventInput => ({
  slug, title: slug, kind, start, end, ongoing, summary: '', hasPage: false,
});

const EVENTS = [
  ev('trains', 'work', '2018-10-01', '2023-05-14'),
  ev('amersham', 'work', '2023-05-15', '2024-04-14'),
  ev('glite', 'work', '2024-04-15', '2026-07-12'),
  ev('octopus', 'work', '2026-07-13', undefined, true),
  ev('cavesapp', 'project', '2023-02-25', undefined, true),
  ev('nss', 'community', '2025-04-01', undefined, true),
  ev('trip', 'trip', '2026-07-17', '2026-07-26'),
  ev('europython', 'community', '2026-07-13', '2026-07-19'),
  ev('athens', 'trip', '2026-04-15', '2026-04-19'),
  ev('talk', 'community', '2026-04-16'),
  ev('matienzo', 'project', '2026-08-10'),
  ev('fosdem', 'community', '2026-01-31', '2026-02-01'),
  ev('fosdem-talk', 'community', '2026-01-31'),
];
const POSTS: PostInput[] = [
  { slug: 'new', title: 'New', date: '2026-09-18', summary: '' },
  { slug: 'langcliffe', title: 'Langcliffe', date: '2022-07-02', summary: '', banner: '/b.jpg' },
];

describe('classify', () => {
  const c = classify(EVENTS, TODAY);

  it('keeps every job in the lane next to the axis', () => {
    expect(c.columns.filter((x) => x.kind === 'work').map((x) => x.lane)).toEqual([0, 0, 0, 0]);
    expect(c.columns.find((x) => x.slug === 'cavesapp')?.lane).toBe(1);
  });

  it('layers a block that overlaps an earlier one', () => {
    expect(c.blocks.find((b) => b.slug === 'trip')?.layered).toBe(false);
    expect(c.blocks.find((b) => b.slug === 'europython')?.layered).toBe(true);
  });

  it('puts a dated item that falls in a block beside it', () => {
    expect(c.points.find((p) => p.slug === 'talk')?.inBlock).toBe('athens');
    expect(c.points.find((p) => p.slug === 'matienzo')?.inBlock).toBeUndefined();
    expect(c.points.find((p) => p.slug === 'fosdem-talk')?.inBlock).toBe('fosdem');
  });
});

describe('column tiers', () => {
  it('steps desktop text down as a segment gets shorter', () => {
    const g = layout('d', classify(EVENTS, TODAY), POSTS, TODAY, FIRST);
    for (const s of g.columns.flatMap((col) => col.segments)) {
      const want = s.h >= 140 ? 'full' : s.h >= 56 ? 'mid' : s.h >= 22 ? 'tiny' : 'none';
      expect(s.tier).toBe(want);
    }
  });

  it('makes room under a dated item for its video', () => {
    const withVideo = EVENTS.map((e) => (e.slug === 'matienzo' ? { ...e, video: 'C_SlKFOVOHE' } : e));
    const plain = layout('d', classify(EVENTS, TODAY), POSTS, TODAY, FIRST);
    const video = layout('d', classify(withVideo, TODAY), POSTS, TODAY, FIRST);
    // Text, a 16:9 player at least 400px wide and a gap, less the plain item's own height.
    expect(video.total - plain.total).toBeGreaterThanOrEqual(96 + 12 + 225 + 24 - 140);
  });
});

describe('dateLabel', () => {
  it('formats each shape', () => {
    expect(dateLabel({ start: '2026-04-15', end: '2026-04-19', ongoing: false }, false)).toBe('15 – 19 Apr 2026');
    expect(dateLabel({ start: '2026-01-31', end: '2026-02-01', ongoing: false }, false)).toBe('31 Jan – 1 Feb 2026');
    expect(dateLabel({ start: '2018-10-01', end: '2023-05-14', ongoing: false }, true)).toBe('2018 – 2023');
    expect(dateLabel({ start: '2023-02-25', ongoing: true }, true)).toBe('2023 – now');
    expect(dateLabel({ start: '2026-04-16', ongoing: false, time: '10:30 – 11:00 Athens time' }, false)).toBe('16 Apr 2026, 10:30 – 11:00 Athens time');
  });
});

describe.each(BREAKPOINTS)('layout at %s', (bp) => {
  const c = classify(EVENTS, TODAY);
  const g = layout(bp, c, POSTS, TODAY, FIRST);
  const overlaps = (a: { y: number; h: number }, b: { y: number; h: number }) => a.y < b.y + b.h && b.y < a.y + a.h;

  it('never draws a column through a post', () => {
    for (const post of g.posts) {
      for (const col of g.columns) for (const s of col.segments) expect(overlaps(s, post), `${col.slug} over ${post.slug}`).toBe(false);
    }
  });

  it('meets each post with no gap above or below', () => {
    const work = g.columns.flatMap((col) => (c.columns.find((x) => x.slug === col.slug)?.lane === 0 ? col.segments : []));
    for (const post of g.posts) {
      expect(work.some((s) => Math.abs(s.y + s.h - post.y) < 0.01)).toBe(true);
      expect(work.some((s) => Math.abs(s.y - (post.y + post.h)) < 0.01)).toBe(true);
    }
  });

  it('keeps dated items clear of the columns', () => {
    for (const p of g.points) {
      for (const col of g.columns) {
        const covers = col.segments.some((s) => s.y <= p.y && p.y < s.y + s.h);
        if (covers) expect(p.x, `${p.slug} over ${col.slug}`).toBeGreaterThanOrEqual(col.x + col.w);
      }
    }
  });

  it('spaces axis labels at least 20px apart', () => {
    const ys = g.ticks.map((t) => t.y).sort((a, b) => a - b);
    for (let i = 1; i < ys.length; i++) expect(ys[i] - ys[i - 1]).toBeGreaterThanOrEqual(20);
  });

  it('adds the run lengths back up to the full height', () => {
    expect(Math.ceil(g.runs.reduce((s, [h, k]) => s + h * k, 0))).toBe(g.total);
  });
});
