## Stack

- [TanStack Start](https://tanstack.com/start) with [Solid 2](https://github.com/solidjs/solid), deployed to Cloudflare Workers
- [Tailwind CSS 4](https://tailwindcss.com) for styling, with Inter and Geist Mono as the fonts
- MDX for posts, compiled to HTML at build time

## Develop

```bash
bun install
bun run dev      # builds content, then starts Vite on http://localhost:4329
bun run build    # content + production build (prerenders every page) + typecheck
bun run deploy   # build and `wrangler deploy`
```

The Donate page lists GitHub sponsors when the Worker has a token:

```bash
bunx wrangler secret put GITHUB_TOKEN
```

For local dev, put `GITHUB_TOKEN=...` in `.dev.vars`. Without it, the page still renders, just without the list.

## How it fits together

- `scripts/build-content.ts` compiles `src/content/blog/*.mdx` to HTML, makes gallery thumbnails and Open Graph images, and writes them to `src/generated/` and `public/`. Both are generated, so they're gitignored. `src/lib/content.ts` loads that JSON in route loaders.
- Every route in `src/routes/` has a Chinese twin under `src/routes/zh/`. Both are thin: they load data, set the `<head>` (`src/lib/seo.ts`), and render the shared page component from `src/pages/`. The root route (`src/routes/__root.tsx`) wraps each page in the header and footer from `src/components/`.
- Strings for both languages live in `src/lib/i18n.tsx`. Switching language moves to the page's other address without a reload.
- `vite build` prerenders every page to static HTML by following links from `/` and `/zh`. Donate is the exception: it renders on request so the sponsor list (`src/server/sponsors.ts`) stays current.
- The Worker (`src/server.ts`) serves the prerendered files. It redirects an English address to its `/zh` twin when the visitor reads Chinese, going by their saved choice or their browser's languages (`src/lib/locale.ts`). Anything without a file goes to the app.
