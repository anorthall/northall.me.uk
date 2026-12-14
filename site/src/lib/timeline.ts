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
 * lane is the open lane's width and rail every other lane's; on phones every lane is a rail.
 * labelFont is a rail's sideways name. vidW is the widest a video gets; width is the widest
 * the timeline gets (0: no limit used). textW is the narrowest it gets, for fitting text.
 * stream is the most of the timeline's width a dated item or block may take.
 */
export const SIZES = {
  m: { axisW: 42, lane: 22, rail: 22, gap: 3, gutter: 10, point: 120, head: 176, post: 340, photoPost: 500, labelFont: 13, vidW: 240, width: 0, textW: 336, stream: 1 },
  t: { axisW: 88, lane: 182, rail: 22, gap: 4, gutter: 20, point: 140, head: 140, post: 300, photoPost: 400, labelFont: 13, vidW: 618, width: 1043, textW: 584, stream: 0.5 },
  d: { axisW: 116, lane: 182, rail: 50, gap: 4, gutter: 28, point: 140, head: 140, post: 300, photoPost: 440, labelFont: 16, vidW: 618, width: 1160, textW: 1020, stream: 0.5 },
} as const;

/**
 * How much a column segment can show. An open lane steps down as the segment gets shorter;
 * a rail has one sideways name, shown when it fits.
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
/** Least space between the foot of a track and an item that starts below it and reaches under it. */
const TRACK_GAP = 48;
/** Space between an item's dates and its summary. */
const SUMMARY_GAP = 6;
/** Least space above a dated item that is not inside a block, so it never touches the item above. */
const POINT_GAP = 24;
/** Height of a dated item's text when a video follows it; phones wrap more, so use their full point height. */
const POINT_TEXT = { m: 0, t: 96, d: 76 } as const;
/** Height of a block's head when it is cut to a strip above a dated item: its text, padding and the cut. */
const SHORT_HEAD = 112;
const POINT_PAD = 22;
/** Dated items and blocks are no wider than this. */
const MAX_TEXT = 640;
/** Title size of dated items and blocks. */
const TITLE = 20;
/** How far a dated item inside a block sits in from the block's left edge: the strip and a gap. */
const IN_BLOCK = { m: STRIP + 4, t: STRIP + 14, d: STRIP + 14 };

/**
 * Lines a text wraps to in a given width, breaking at spaces. Character widths are an
 * average for Overpass; bold runs a little wider. Errs long rather than short.
 */
export function wrap(text: string, font: number, width: number, bold = false): number {
  if (!text) return 0;
  const em = font * (bold ? 0.6 : 0.54);
  const max = Math.max(1, Math.floor(width / em));
  let lines = 1;
  let used = 0;
  for (const word of text.split(/\s+/)) {
    const len = word.length;
    if (used === 0) used = len;
    else if (used + 1 + len <= max) used += 1 + len;
    else {
      lines++;
      used = len;
    }
    while (used > max) {
      lines++;
      used -= max;
    }
  }
  return lines;
}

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
/** railOf: a track's start entry, a dated item where the track begins. */
export type Point = EventInput & { dates: string; inBlock?: string; railOf?: string };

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

  // Lanes: lane 0, next to the axis, is kept for work, even when no job is running.
  // Then by start date: an event takes the lowest lane free for its whole span.
  const cols = events.filter(isColumn).sort((a, b) => Number(b.kind === 'work') - Number(a.kind === 'work') || a.start.localeCompare(b.start));
  const laneEnds: string[] = [];
  const columns = cols.map((e) => {
    const from = e.kind === 'work' ? 0 : 1;
    let lane = laneEnds.findIndex((end, i) => i >= from && end < e.start);
    if (lane === -1) lane = Math.max(laneEnds.length, from);
    for (let i = laneEnds.length; i < lane; i++) laneEnds[i] = '';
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

  // Every track except work gets a start entry, so its details show in the stream as well as on its rail.
  const starts = columns.filter((col) => col.lane > 0).map(({ lane: _, dates: __, ...col }) => ({ ...col, slug: `${col.slug}--start`, railOf: col.slug }));
  const points = [...events.filter(isPoint), ...starts].map((e) => ({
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
  /**
   * x and w are for the default state, lane 0 open. Each segment's tier is for that state;
   * open and rail say what it shows when its lane is open and when it is a rail.
   */
  columns: { slug: string; lane: number; segments: Segment[]; x: number; w: number }[];
  /** after: the highest lane beside the item. Opening a higher lane slides every lane up to
   *  this one left, so the page slides the item with them. */
  blocks: { slug: string; x: number; y: number; h: number; after: number; strip?: { y: number; h: number } }[];
  /** reach: for a track's start entry, the gap from its rail's right edge to the item, lane 0 open. */
  points: { slug: string; x: number; y: number; after: number; reach?: number }[];
  posts: { slug: string; x: number; y: number; h: number; after: number }[];
  ticks: { key: string; label: string; y: number; year: boolean }[];
  /** Height of a rail's name box, shared by every rail so the names start level. */
  railText: number;
}

export interface Segment {
  y: number;
  h: number;
  tier: Tier;
  open: Tier;
  rail: Tier;
}

export function layout(bp: Breakpoint, c: Classified, posts: PostInput[], today: string, first: string): Geometry {
  const z = SIZES[bp];
  const inBlock = IN_BLOCK[bp];
  // Phones set boxes and dated items smaller: 18px titles over 14px text.
  const tf = bp === 'm' ? 18 : TITLE;
  const bf = bp === 'm' ? 14 : 15;
  const ix = (iso: string) => Math.round(days(iso, today));
  const n = ix(first) + 1;
  const end = (e: { end?: string }) => (e.end ? ix(e.end) : 0);

  const H = new Array<number>(n).fill(QUIET);
  const grow = (i: number, h: number) => {
    if (i >= 0 && i < n) H[i] = Math.max(H[i], h);
  };
  grow(0, TOP);
  // Lane 0 starts open; every other lane is a rail. On phones lane and rail are the same.
  const laneW = (lane: number) => (lane === 0 ? z.lane : z.rail);
  const laneX = (lane: number) => {
    let x = z.axisW + 8;
    for (let i = 0; i < lane; i++) x += laneW(i) + z.gap;
    return x;
  };
  // Left edge of the free space beside whatever columns run between days a and b.
  // The highest lane with a column alongside days a..b, or -1: an item there sits just right of it.
  const after = (a: number, b: number) => {
    let top = -1;
    for (const col of c.columns) if (end(col) <= b && ix(col.start) >= a) top = Math.max(top, col.lane);
    return top;
  };
  const freeX = (a: number, b: number) => laneX(after(a, b) + 1) - z.gap + z.gutter;

  // Left edges depend only on columns and blocks, not on day heights, so they can come first.
  const blockX = (b: Block) => freeX(end(b), ix(b.start));
  const pointX = (p: Point) => {
    const host = c.blocks.find((b) => b.slug === p.inBlock);
    return host ? blockX(host) + inBlock : freeX(ix(p.start), ix(p.start));
  };

  // Block heads: padding, then title, dates and summary at 15px with 1.3 line height.
  for (const b of c.blocks) {
    for (let i = end(b); i <= ix(b.start); i++) grow(i, BLOCK_DAY);
    const avail = Math.min(MAX_TEXT, z.textW * z.stream, z.textW - blockX(b)) - 36 - (b.layered ? 22 : 0);
    const text = 24 + wrap(b.title, tf, avail, true) * tf * 1.3 + bf * 1.3 * (wrap(b.dates, bf, avail, true) + wrap(b.summary, bf, avail)) + (b.summary ? SUMMARY_GAP : 0);
    const span = ix(b.start) - end(b);
    // A block with a dated item inside is cut to a strip above it, so its head only
    // needs to fit its own text, not the full head height.
    const inside = c.points.filter((p) => p.inBlock === b.slug).map((p) => ix(p.start));
    if (inside.length) {
      const above = Math.max(...inside) - end(b);
      grow(end(b), Math.max(BLOCK_DAY, Math.max(SHORT_HEAD, text + 18) - (above - 1) * BLOCK_DAY));
    } else grow(end(b), Math.max(BLOCK_DAY, text + 3 - span * BLOCK_DAY));
  }

  // A talk recording adds a 16:9 player under the text, as wide as the space allows.
  // Its text-and-player height is kept, so a block's strip can stop at the player's foot.
  const videoFoot = new Map<string, number>();
  for (const p of c.points) {
    // Fit the wrapped text: the title, then dates and summary at 15px.
    const avail = Math.min(MAX_TEXT, z.textW * z.stream, z.textW - pointX(p)) - POINT_PAD - (p.inBlock ? inBlock : 0);
    const text = wrap(p.title, tf, avail, true) * tf * 1.35 + (wrap(p.dates, bf, avail, true) + wrap(p.summary, bf, avail)) * bf * 1.35 + (p.summary ? SUMMARY_GAP : 0);
    if (!p.video) {
      grow(ix(p.start), Math.max(z.point, text + POINT_GAP));
      continue;
    }
    const w = z.width ? Math.min(z.vidW, z.width * z.stream - POINT_PAD - (p.inBlock ? inBlock : 0), z.width - pointX(p) - POINT_PAD) : z.vidW;
    const foot = Math.max(POINT_TEXT[bp], text) + 12 + Math.round((w * 9) / 16);
    videoFoot.set(p.slug, foot);
    // Inside a block the strip ends at the player; elsewhere leave the usual gap.
    grow(ix(p.start), foot + (p.inBlock ? 12 : POINT_GAP));
  }
  // Posts sit beside the tracks, like dated items. Fit the wrapped title and summary;
  // a photo gets at least 200px under them.
  const postX = (p: PostInput) => freeX(ix(p.date), ix(p.date));
  const postH = (p: PostInput) => {
    const avail = Math.min(MAX_TEXT, z.textW * z.stream, z.textW - postX(p)) - POINT_PAD;
    const font = bp === 'm' ? 26 : p.banner ? 32 : 36;
    const text = 36 + 21 + 6 + wrap(p.title, font, avail, true) * font * 1.1 + 6 + wrap(p.summary, 17, avail) * 23.8;
    return p.banner ? Math.max(z.photoPost, text + 14 + 200) : Math.max(z.post, text + 12);
  };
  for (const p of posts) grow(ix(p.date), postH(p));
  for (const p of [...c.points.map((x) => (x.inBlock ? undefined : x.start)), ...posts.map((x) => x.date)]) if (p) grow(ix(p) - 1, POINT_GAP);

  // An open lane shows its track's title, dates, summary and website at the top of the
  // track. Where a track would show all that, make it tall enough for every line.
  if (bp !== 'm') {
    const avail = z.lane - 24;
    for (const col of c.columns) {
      const text = 36 + 19.5 * (wrap(col.title, 15, avail, true) + wrap(col.dates, 15, avail, true) + wrap(col.summary, 15, avail)) + 17 + (col.url ? 28 : 0) + 8;
      let h = -3;
      for (let i = end(col); i <= ix(col.start); i++) h += H[i];
      if (h >= 140 && h < text) H[end(col)] += text - h;
    }
  }

  // Every month with a dated item, block or post always gets its month label.
  const at = (i: number) => new Date(Date.parse(today) - i * DAY);
  const tickOffset = new Map<number, number>();
  const mark = (day: number, off: number) => tickOffset.set(day, Math.min(tickOffset.get(day) ?? off, off));
  for (const p of c.points) mark(ix(p.start), 5);
  for (const b of c.blocks) mark(end(b), 25);
  for (const p of posts) mark(ix(p.date), 28);
  const boundaries: number[] = [];
  for (let i = 1; i < n; i++) if (at(i - 1).getUTCMonth() !== at(i).getUTCMonth()) boundaries.push(i);
  const firstLabelled = new Map<number, number>();
  boundaries.forEach((i, k) => {
    const next = boundaries[k + 1] ?? n;
    for (let e = i; e < next; e++) {
      if (!tickOffset.has(e)) continue;
      firstLabelled.set(i, e);
      break;
    }
  });

  const Y = [0];
  H.forEach((h, i) => Y.push(Y[i] + h));
  const boundaryY = (i: number) => Y[i];

  // Tops of everything in the stream, to keep a track's foot clear of whatever starts below it.
  const tops = [
    ...c.blocks.map((b) => ({ day: end(b), x: blockX(b) })),
    ...c.points.map((p) => ({ day: ix(p.start), x: pointX(p) })),
    ...posts.map((p) => ({ day: ix(p.date), x: postX(p) })),
  ];
  const columns = c.columns.map((col) => {
    const segments: Geometry['columns'][number]['segments'] = [];
    const last = ix(col.start);
    const add = (from: number, to: number) => {
      let h = Y[to] - Y[from] - 3;
      // An item that starts after the track ends and reaches under it gets a clear gap above it.
      const right = laneX(col.lane) + laneW(col.lane);
      for (const t of tops) if (t.day >= to && t.x < right) h = Math.min(h, Y[t.day] - TRACK_GAP - Y[from]);
      if (h <= 0) return;
      // Too short for a label: draw nothing. It stays in the list, with no height, so
      // segment numbers still match across breakpoints.
      if (h < MIN_SEGMENT) {
        segments.push({ y: Y[from], h: 0, tier: 'none', open: 'none', rail: 'none' });
        return;
      }
      const name = col.short ?? col.title;
      // Desktop rails also show the dates, at 13px, under the name.
      const rail: Tier = h >= Math.max(name.length * z.labelFont, bp === 'd' ? col.dates.length * 13 : 0) * 0.58 + 48 ? 'narrow' : 'none';
      // Phones have no open lane.
      const open: Tier = bp === 'm' ? 'none' : h >= 140 ? 'full' : h >= 56 ? 'mid' : 'tiny';
      segments.push({ y: Y[from], h, tier: bp !== 'm' && col.lane === 0 ? open : rail, open, rail });
    };
    add(end(col), last + 1);
    return { slug: col.slug, lane: col.lane, segments, x: laneX(col.lane), w: laneW(col.lane) };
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
      // On phones a box shrinks to its text, so its strip starts at the box's top, behind it.
      const top = bp === 'm' && !b.layered ? y : y + cut - 4;
      strip = { y: top, h: y + h - top };
      // If that item ends in a video, the strip stops at the item's top: the item draws the
      // rest itself, down to the player's foot, so it ends exactly there at any width.
      const foot = insidePoints.filter((p) => ix(p.start) === last).map((p) => videoFoot.get(p.slug) ?? 0);
      if (Math.max(...foot) > 0) strip.h = Y[last] + 1 - strip.y;
      h = cut;
    }
    return { slug: b.slug, x: blockX(b), y, h, after: after(end(b), ix(b.start)), strip };
  });

  const points = c.points.map((p) => {
    const rail = c.columns.find((col) => col.slug === p.railOf);
    const reach = rail ? pointX(p) - laneX(rail.lane) - laneW(rail.lane) : undefined;
    const host = c.blocks.find((b) => b.slug === p.inBlock);
    const beside = host ? after(end(host), ix(host.start)) : after(ix(p.start), ix(p.start));
    return { slug: p.slug, x: pointX(p), y: Y[ix(p.start)], after: beside, reach };
  });

  const postGeo = posts.map((p) => ({ slug: p.slug, x: postX(p), y: Y[ix(p.date)], h: postH(p), after: after(ix(p.date), ix(p.date)) }));

  // Axis labels: years, then months: always for a month with something in it, elsewhere wherever there is room.
  const ticks: Geometry['ticks'] = [];
  for (let i = 1; i < n; i++) {
    const d = at(i);
    if (d.getUTCMonth() === 11 && d.getUTCDate() === 31) ticks.push({ key: `y${d.getUTCFullYear()}`, label: String(d.getUTCFullYear()), y: boundaryY(i), year: true });
  }
  // Required months first, so the optional ones keep clear of them.
  for (const required of [true, false]) {
    for (const i of boundaries) {
      const d = at(i);
      const y = boundaryY(i);
      // December's boundary already carries the year.
      if (firstLabelled.has(i) !== required || (d.getUTCMonth() === 11 && d.getUTCDate() === 31)) continue;
      const room = required ? y > 40 : y > 72 && ticks.every((t) => Math.abs(t.y - y) >= LABEL_SPACING);
      if (room) ticks.push({ key: `m${d.getUTCFullYear()}-${d.getUTCMonth()}`, label: MONTHS[d.getUTCMonth()], y, year: false });
    }
  }

  const runs: [number, number][] = [];
  for (const h of H) {
    const lastRun = runs[runs.length - 1];
    if (lastRun && lastRun[0] === h) lastRun[1]++;
    else runs.push([h, 1]);
  }

  // Rail names all start the same distance down, so the longest one sets it.
  const railText = Math.max(0, ...c.columns.map((col) => Math.max((col.short ?? col.title).length * z.labelFont, bp === 'd' ? col.dates.length * 13 : 0) * 0.58)) + 36;

  return { total: Math.ceil(Y[n]), runs, columns, blocks, points, posts: postGeo, ticks, railText };
}
