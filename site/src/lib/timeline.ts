/**
 * Timeline layout, worked out at build time.
 *
 * Newest first: day 0 is today, at the top. Every day gets a height, and an item's
 * position is the sum of the heights above it. Quiet days are short; a day with a
 * dated item, the start of a block or a post grows to fit it, so time "pauses" there.
 *
 * Positions differ by screen size, so the layout runs once per breakpoint and the
 * page picks one with CSS. Nothing here runs in the browser.
 */

export type Kind = 'work' | 'conference' | 'trip' | 'project' | 'community';
export type Breakpoint = 'm' | 't' | 'd';
export const BREAKPOINTS: Breakpoint[] = ['m', 't', 'd'];

export interface EventInput {
  slug: string;
  title: string;
  kind: Kind;
  start: string;
  end?: string;
  ongoing: boolean;
  summary: string;
  short?: string;
  hasPage: boolean;
  /** Has a page worth opening (body text or a video); otherwise it is shown but not linked. */
  linked?: boolean;
  /** Time of day, shown after a single-day event's date. */
  time?: string;
  /** YouTube video id, for a talk recording. */
  video?: string;
  /** The organisation's, event's or project's own website. */
  url?: string;
}

export interface PostInput {
  slug: string;
  title: string;
  date: string;
  summary: string;
  banner?: string;
}

/**
 * Sizes per breakpoint, in CSS px. Heights are what each kind of item needs to fit.
 * vidW is the widest a video gets; width is the widest the timeline gets (0: no limit used).
 */
export const SIZES = {
  m: { axisW: 60, lane: 22, gap: 3, gutter: 10, point: 176, head: 176, post: 340, photoPost: 500, labelFont: 13, vidW: 240, width: 0 },
  t: { axisW: 88, lane: 42, gap: 4, gutter: 20, point: 140, head: 140, post: 300, photoPost: 400, labelFont: 16, vidW: 618, width: 1043 },
  d: { axisW: 116, lane: 132, gap: 4, gutter: 28, point: 140, head: 140, post: 300, photoPost: 440, labelFont: 16, vidW: 618, width: 1160 },
} as const;

/**
 * How much a column segment can show. Desktop steps down as the segment gets shorter;
 * phone and tablet have one sideways name, shown when it fits.
 */
export type Tier = 'full' | 'mid' | 'tiny' | 'narrow' | 'none';

/** A span longer than this many days becomes a column; shorter, a block. */
export const COLUMN_DAYS = 60;
const QUIET = 0.7;
const TOP = 120;
const STRIP = 18;
const BLOCK_DAY = 14;
const MIN_SEGMENT = 22;
const LABEL_SPACING = 36;
/** Least space above a dated item that is not inside a block, so it never touches the item above. */
const POINT_GAP = 24;
/** Height of a dated item's text when a video follows it; phones wrap more, so use their full point height. */
const POINT_TEXT = { m: 0, t: 96, d: 76 } as const;
/** Height of a block's head when it is cut to a strip above a dated item: its text, padding and the cut. */
const SHORT_HEAD = 112;
const POINT_PAD = 22;

const DAY = 86_400_000;
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export const formatDay = (iso: string) => {
  const d = new Date(iso + 'T00:00:00Z');
  return `${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]} ${d.getUTCFullYear()}`;
};
const year = (iso: string) => iso.slice(0, 4);

/** "15 – 19 Apr 2026", "31 Jan – 1 Feb 2026", "2018 – 2023", "2023 – now". */
export function dateLabel(e: Pick<EventInput, 'start' | 'end' | 'ongoing' | 'time'>, column: boolean): string {
  if (!e.end && !e.ongoing && e.time) return `${formatDay(e.start)}, ${e.time}`;
  if (column) return `${year(e.start)} – ${e.end ? year(e.end) : 'now'}`;
  if (!e.end) return e.ongoing ? `${formatDay(e.start)} – now` : formatDay(e.start);
  const [a, b] = [formatDay(e.start).split(' '), formatDay(e.end).split(' ')];
  if (a[2] !== b[2]) return `${a.join(' ')} – ${b.join(' ')}`;
  if (a[1] !== b[1]) return `${a[0]} ${a[1]} – ${b.join(' ')}`;
  return `${a[0]} – ${b.join(' ')}`;
}

export type Column = EventInput & { lane: number; dates: string };
export type Block = EventInput & { dates: string; layered: boolean };
export type Point = EventInput & { dates: string; inBlock?: string };

export interface Classified {
  columns: Column[];
  blocks: Block[];
  points: Point[];
}

const days = (a: string, b: string) => (Date.parse(b) - Date.parse(a)) / DAY;

/** Sort events into columns, blocks and dated points, and give each column a lane. */
export function classify(events: EventInput[], today: string): Classified {
  const isColumn = (e: EventInput) => (e.end || e.ongoing) && days(e.start, e.end ?? today) > COLUMN_DAYS;
  const isPoint = (e: EventInput) => !e.end && !e.ongoing;

  // Lanes: work first so it always sits next to the axis, then by start date.
  // An event takes the lowest lane free for its whole span.
  const cols = events.filter(isColumn).sort((a, b) => Number(b.kind === 'work') - Number(a.kind === 'work') || a.start.localeCompare(b.start));
  const laneEnds: string[] = [];
  const columns = cols.map((e) => {
    let lane = laneEnds.findIndex((end) => end < e.start);
    if (lane === -1) lane = laneEnds.length;
    laneEnds[lane] = e.end ?? '9999-12-31';
    return { ...e, lane, dates: dateLabel(e, true) };
  });

  const blockEvents = events.filter((e) => !isColumn(e) && !isPoint(e)).sort((a, b) => (b.end ?? today).localeCompare(a.end ?? today));
  const blocks = blockEvents.map((e, i) => ({
    ...e,
    dates: dateLabel(e, false),
    // A block that overlaps one drawn before it is layered on top, set in from the left.
    layered: blockEvents.slice(0, i).some((o) => o.start <= (e.end ?? today) && (o.end ?? today) >= e.start),
  }));

  const points = events.filter(isPoint).map((e) => ({
    ...e,
    dates: dateLabel(e, false),
    // Includes a block's first day: a talk on day one of a conference sits beside it.
    inBlock: blocks.find((b) => b.start <= e.start && (b.end ?? today) >= e.start)?.slug,
  }));

  return { columns, blocks, points };
}

export interface Geometry {
  total: number;
  /** Run-length day heights, [height, count], for the scrolling date in the browser. */
  runs: [number, number][];
  columns: { slug: string; segments: { y: number; h: number; tier: Tier }[]; x: number; w: number }[];
  blocks: { slug: string; x: number; y: number; h: number; strip?: { y: number; h: number } }[];
  points: { slug: string; x: number; y: number }[];
  posts: { slug: string; x: number; y: number; h: number }[];
  ticks: { key: string; label: string; y: number; year: boolean }[];
}

export function layout(bp: Breakpoint, c: Classified, posts: PostInput[], today: string, first: string): Geometry {
  const z = SIZES[bp];
  const ix = (iso: string) => Math.round(days(iso, today));
  const n = ix(first) + 1;
  const end = (e: { end?: string }) => (e.end ? ix(e.end) : 0);

  const H = new Array<number>(n).fill(QUIET);
  const grow = (i: number, h: number) => {
    if (i >= 0 && i < n) H[i] = Math.max(H[i], h);
  };
  grow(0, TOP);
  for (const b of c.blocks) {
    for (let i = end(b); i <= ix(b.start); i++) grow(i, BLOCK_DAY);
    // A block with a dated item inside is cut to a strip above it, so its head only
    // needs to fit its own text, not the full head height.
    const inside = c.points.filter((p) => p.inBlock === b.slug).map((p) => ix(p.start));
    if (inside.length && bp !== 'm') {
      const above = Math.max(...inside) - end(b);
      grow(end(b), Math.max(BLOCK_DAY, SHORT_HEAD - (above - 1) * BLOCK_DAY));
    } else grow(end(b), z.head);
  }
  const laneX = (lane: number) => z.axisW + 8 + lane * (z.lane + z.gap);
  // Left edge of the free space beside whatever columns run between days a and b.
  const freeX = (a: number, b: number) => {
    let top = -1;
    for (const col of c.columns) if (end(col) <= b && ix(col.start) >= a) top = Math.max(top, col.lane);
    return laneX(top + 1) - z.gap + z.gutter;
  };

  // Left edges depend only on columns and blocks, not on day heights, so they can come first.
  const blockX = (b: Block) => freeX(end(b), ix(b.start));
  const pointX = (p: Point) => {
    const host = c.blocks.find((b) => b.slug === p.inBlock);
    return host ? blockX(host) + STRIP + 14 : freeX(ix(p.start), ix(p.start));
  };

  // A talk recording adds a 16:9 player under the text, as wide as the space allows.
  // Its text-and-player height is kept, so a block's strip can stop at the player's foot.
  const videoFoot = new Map<string, number>();
  for (const p of c.points) {
    if (!p.video) {
      grow(ix(p.start), z.point);
      continue;
    }
    const w = z.width ? Math.min(z.vidW, z.width - pointX(p) - POINT_PAD) : z.vidW;
    const foot = (bp === 'm' ? z.point : POINT_TEXT[bp]) + 12 + Math.round((w * 9) / 16);
    videoFoot.set(p.slug, foot);
    // Inside a block the strip ends at the player; elsewhere leave the usual gap.
    grow(ix(p.start), foot + (p.inBlock ? 12 : POINT_GAP));
  }
  for (const p of posts) grow(ix(p.date), p.banner ? z.photoPost : z.post);
  for (const p of c.points) if (!p.inBlock) grow(ix(p.start) - 1, POINT_GAP);

  const Y = [0];
  H.forEach((h, i) => Y.push(Y[i] + h));

  // Columns stop at each post and pick up again after it.
  const cuts = posts.map((p) => ix(p.date)).sort((a, b) => a - b);
  const columns = c.columns.map((col) => {
    const segments: Geometry['columns'][number]['segments'] = [];
    const last = ix(col.start);
    const add = (from: number, to: number) => {
      const h = Y[to] - Y[from] - (cuts.includes(to) ? 0 : 3);
      if (h <= 0) return;
      // Too short for a label, e.g. a sliver between two posts: draw nothing. It stays in
      // the list, with no height, so segment numbers still match across breakpoints.
      if (h < MIN_SEGMENT) {
        segments.push({ y: Y[from], h: 0, tier: 'none' });
        return;
      }
      const name = bp === 'd' ? col.title : col.short ?? col.title;
      let tier: Tier;
      if (bp === 'd') tier = h >= 140 ? 'full' : h >= 56 ? 'mid' : h >= 22 ? 'tiny' : 'none';
      else tier = h >= name.length * z.labelFont * 0.58 + 24 ? 'narrow' : 'none';
      segments.push({ y: Y[from], h, tier });
    };
    let a = end(col);
    for (const cut of cuts) {
      if (cut >= a && cut <= last) {
        add(a, cut);
        a = cut + 1;
      }
    }
    add(a, last + 1);
    return { slug: col.slug, segments, x: laneX(col.lane), w: z.lane };
  });

  const blocks = c.blocks.map((b) => {
    const a = end(b);
    const y = Y[a];
    let h = Y[ix(b.start) + 1] - y - 3;
    const insidePoints = c.points.filter((p) => p.inBlock === b.slug);
    const inside = insidePoints.map((p) => ix(p.start));
    let strip: { y: number; h: number } | undefined;
    if (inside.length) {
      // Narrow to a strip above the first dated item inside, so the item sits beside it.
      const last = Math.max(...inside);
      const cut = Y[last] - 14 - y;
      strip = { y: y + cut - 4, h: h - cut + 4 };
      // If that item ends in a video, the strip stops at the player's foot.
      const foot = insidePoints.filter((p) => ix(p.start) === last).map((p) => videoFoot.get(p.slug) ?? 0);
      if (Math.max(...foot) > 0) strip.h = Y[last] + Math.max(...foot) - strip.y;
      h = cut;
    }
    return { slug: b.slug, x: blockX(b), y, h, strip };
  });

  const points = c.points.map((p) => {
    return { slug: p.slug, x: pointX(p), y: Y[ix(p.start)] };
  });

  const postGeo = posts.map((p) => ({ slug: p.slug, x: laneX(0), y: Y[ix(p.date)], h: p.banner ? z.photoPost : z.post }));

  // Axis labels: years first, then post days, then months wherever there is room.
  const ticks: Geometry['ticks'] = [];
  const at = (i: number) => new Date(Date.parse(today) - i * DAY);
  for (let i = 1; i < n; i++) {
    const d = at(i);
    if (d.getUTCMonth() === 11 && d.getUTCDate() === 31) ticks.push({ key: `y${d.getUTCFullYear()}`, label: String(d.getUTCFullYear()), y: Y[i], year: true });
  }
  for (const p of posts) {
    const d = at(ix(p.date));
    ticks.push({ key: `p${p.slug}`, label: `${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]}`, y: Y[ix(p.date)] + 28, year: false });
  }
  for (let i = 1; i < n; i++) {
    const d = at(i);
    if (at(i - 1).getUTCMonth() !== d.getUTCMonth() && Y[i] > 72 && ticks.every((t) => Math.abs(t.y - Y[i]) >= LABEL_SPACING)) {
      ticks.push({ key: `m${d.getUTCFullYear()}-${d.getUTCMonth()}`, label: MONTHS[d.getUTCMonth()], y: Y[i], year: false });
    }
  }

  const runs: [number, number][] = [];
  for (const h of H) {
    const lastRun = runs[runs.length - 1];
    if (lastRun && lastRun[0] === h) lastRun[1]++;
    else runs.push([h, 1]);
  }

  return { total: Math.ceil(Y[n]), runs, columns, blocks, points, posts: postGeo, ticks };
}
