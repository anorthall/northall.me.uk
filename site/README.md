# northall.me.uk

A static site built with [Astro](https://astro.build): a timeline of work, trips, projects
and posts. There is no server-side code; `pnpm build` writes plain HTML to `dist/`, and the
Deploy workflow copies it to the server with rsync.

## Working on it

```sh
pnpm install
pnpm dev      # http://localhost:4321
pnpm test     # timeline layout tests
pnpm build    # type-check, then build to dist/
```

## Adding things

- **A post:** a Markdown file in `src/content/posts/`, with `title`, `date`, `summary` and
  optionally `banner` (an image under `public/`). It appears on the timeline on its date.
- **An event:** a Markdown file in `src/content/events/`, with `title`, `kind` (work,
  conference, trip, project or community), `start`, and `end` or `ongoing: true`. With only `start` it is a single
  day; over 60 days it becomes a column. Text under the front matter goes on its own page.
- **A page:** a Markdown file in `src/content/pages/`, served at `/<file name>/`.

The schema is in `src/content.config.ts`; a bad date or a missing field fails the build.

## How the timeline is laid out

`src/lib/timeline.ts` gives every day a height: quiet days are under a pixel, days with something
on them grow to fit it. It runs once each for phone, tablet and desktop at build time, and the
page picks the right positions with CSS. Browser scripts only add behaviour on top: the date
that follows the scroll, opening tracks, the phone sheet, and click-to-play videos.

The timeline's top is the build date, so rebuild now and then (or on a schedule) to keep it current.
