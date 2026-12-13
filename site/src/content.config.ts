import { defineCollection, z } from 'astro:content';
import { glob } from 'astro/loaders';

// YAML reads an unquoted 2024-04-15 as a Date, a quoted one as a string: accept both,
// and keep a plain YYYY-MM-DD string.
const isoDate = z.coerce.date().transform((d) => d.toISOString().slice(0, 10));

const posts = defineCollection({
  loader: glob({ pattern: '*.md', base: './src/content/posts' }),
  schema: z.object({
    title: z.string(),
    date: isoDate,
    summary: z.string(),
    banner: z.string().optional(),
    draft: z.boolean().default(false),
  }),
});

/**
 * One file per event. Which shape it takes on the timeline follows from its dates:
 * - `start` only: a single day, drawn as a line with a title.
 * - `start` and `end` (or `ongoing`): a block. Over 60 days it becomes a column.
 * Write a body under the front matter to give the event its own page.
 */
const events = defineCollection({
  loader: glob({ pattern: '*.md', base: './src/content/events' }),
  schema: z
    .object({
      title: z.string(),
      kind: z.enum(['work', 'conference', 'trip', 'project', 'community']),
      start: isoDate,
      end: isoDate.optional(),
      ongoing: z.boolean().default(false),
      /** Optional line under the title. */
      summary: z.string().default(''),
      /** Name for the narrow sideways label on phones, if the title is long. */
      short: z.string().optional(),
      /** Time of day for a single-day event, shown after its date, e.g. "10:30 – 11:00 Athens time". */
      time: z.string().optional(),
      /** The organisation's, event's or project's own website. */
      url: z.string().url().optional(),
      /** YouTube video id of a talk recording, shown as a player. */
      video: z.string().regex(/^[\w-]{11}$/, 'use the 11-character YouTube video id').optional(),
    })
    .refine((e) => !(e.end && e.ongoing), 'an event cannot have an end and be ongoing')
    .refine((e) => !e.end || e.end >= e.start, 'end is before start'),
});

const pages = defineCollection({
  loader: glob({ pattern: '*.md', base: './src/content/pages' }),
  schema: z.object({ title: z.string(), summary: z.string() }),
});

export const collections = { posts, events, pages };
