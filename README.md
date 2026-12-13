# northall.me.uk
My personal website, [northall.me.uk](https://northall.me.uk/).

Built with [Astro](https://astro.build/) as a timeline. The site lives in `site/`:

```sh
cd site
pnpm install
pnpm dev     # local preview
pnpm test    # timeline layout tests
pnpm build   # type check and build to site/dist
```

Timeline entries are Markdown files in `site/src/content/events/`, posts in `site/src/content/posts/`.

Deployed to a Hetzner server (served by Caddy) via the `Deploy` GitHub Actions workflow on every push to `main`.
