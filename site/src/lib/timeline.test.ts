import { describe, expect, it } from 'vitest';
import { BREAKPOINTS, SIZES, classify, dateLabel, layout, wrap, type EventInput, type PostInput } from './timeline';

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

  it('never puts anything but work in lane 0, even with no job running', () => {
    const only = classify([ev('club', 'community', '2020-01-01', '2021-01-01'), ev('repo', 'project', '2020-06-01', undefined, true)], TODAY);
    expect(only.columns.map((x) => [x.slug, x.lane])).toEqual([['club', 1], ['repo', 2]]);
  });

  it('gives every track but work a start entry on its start date', () => {
    const starts = c.points.filter((p) => p.railOf);
    expect(starts.map((p) => p.railOf).sort()).toEqual(['cavesapp', 'nss']);
    const nss = starts.find((p) => p.railOf === 'nss')!;
    expect(nss).toMatchObject({ slug: 'nss--start', start: '2025-04-01', dates: '1 Apr 2025 – now' });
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
  it.each(['t', 'd'] as const)('steps open-lane text down as a segment gets shorter at %s', (bp) => {
    const g = layout(bp, classify(EVENTS, TODAY), POSTS, TODAY, FIRST);
    for (const s of g.columns.flatMap((col) => col.segments)) {
      const want = s.h === 0 ? 'none' : s.h >= 140 ? 'full' : s.h >= 56 ? 'mid' : 'tiny';
      expect(s.open).toBe(want);
    }
  });

  it.each(BREAKPOINTS)('shows a rail name only where it fits, and lane 0 open by default, at %s', (bp) => {
    const c = classify(EVENTS, TODAY);
    const g = layout(bp, c, POSTS, TODAY, FIRST);
    for (const col of g.columns) {
      const e = c.columns.find((x) => x.slug === col.slug)!;
      const need = Math.max((e.short ?? e.title).length * SIZES[bp].labelFont, bp === 'd' ? e.dates.length * 13 : 0) * 0.58 + 48;
      for (const s of col.segments) {
        expect(s.rail).toBe(s.h > 0 && s.h >= need ? 'narrow' : 'none');
        expect(s.tier).toBe(bp !== 'm' && col.lane === 0 ? s.open : s.rail);
      }
    }
  });

  it.each(BREAKPOINTS)('sizes lane 0 as open and the rest as rails at %s', (bp) => {
    const z = SIZES[bp];
    const g = layout(bp, classify(EVENTS, TODAY), POSTS, TODAY, FIRST);
    for (const col of g.columns) {
      expect(col.w).toBe(col.lane === 0 ? z.lane : z.rail);
      expect(col.x).toBe(col.lane === 0 ? z.axisW + 8 : z.axisW + 8 + z.lane + z.gap + (col.lane - 1) * (z.rail + z.gap));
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

describe('text height', () => {
  it('wraps at word breaks', () => {
    expect(wrap('', 15, 100)).toBe(0);
    expect(wrap('short', 15, 400)).toBe(1);
    // 15px at 0.54em is about 8px a character: 12 fit in 100px, 9 in 80px.
    expect(wrap('Django on the Med 2026', 15, 100)).toBe(2);
    expect(wrap('Django on the Med 2026', 15, 80)).toBe(3);
    expect(wrap('Copenhagen', 15, 40)).toBe(3);
  });

  it('grows a dated item with a long title and summary on a narrow stream', () => {
    const long = ev('dsf', 'community', '2026-05-25');
    long.title = 'Became a Django Software Foundation Individual Member';
    long.summary = 'Recognised for contributions to the Django community through organising events and volunteering.';
    const plain = layout('m', classify([...EVENTS, ev('dsf', 'community', '2026-05-25')], TODAY), POSTS, TODAY, FIRST);
    const grown = layout('m', classify([...EVENTS, long], TODAY), POSTS, TODAY, FIRST);
    expect(grown.total).toBeGreaterThan(plain.total);
  });

  it('grows a block head with a long summary', () => {
    const block = ev('med', 'conference', '2026-10-20', '2026-10-22');
    const long = { ...block, summary: 'A long summary that will not fit on a narrow phone. '.repeat(4) };
    const plain = layout('m', classify([...EVENTS, block], TODAY), POSTS, TODAY, FIRST);
    const grown = layout('m', classify([...EVENTS, long], TODAY), POSTS, TODAY, FIRST);
    expect(grown.total).toBeGreaterThan(plain.total);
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

  it('puts posts beside the columns, not across them', () => {
    for (const post of g.posts) {
      for (const col of g.columns) {
        if (col.segments.some((s) => overlaps(s, post))) expect(post.x, `${post.slug} over ${col.slug}`).toBeGreaterThanOrEqual(col.x + col.w);
      }
    }
  });

  it('draws each column as one unbroken segment', () => {
    for (const col of g.columns) expect(col.segments).toHaveLength(1);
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
