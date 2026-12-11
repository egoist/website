Just some guy's blog, dressed up as a retro desktop: EgoistOS.

## Stack

- [TanStack Start](https://tanstack.com/start) with [Solid 2](https://github.com/solidjs/solid), deployed to Cloudflare Workers
- [ui-sdk](https://ui-sdk.dev) for the menu bar, dock, file list, dialogs, and the window/icon behaviors (move, resize, lasso, selection)

## Develop

```bash
bun install
bun run dev      # builds content, then starts Vite on http://localhost:4329
bun run build    # content + production build + typecheck
bun run deploy   # build and `wrangler deploy`
```

The Donate window lists GitHub sponsors when the Worker has a token:

```bash
bunx wrangler secret put GITHUB_TOKEN
```

For local dev, put `GITHUB_TOKEN=...` in `.dev.vars`. Without it, the window opens with an empty list.

## How it fits together

- `scripts/build-content.ts` compiles `src/content/blog/*.mdx` to HTML, makes gallery thumbnails and Open Graph images, and writes them to `src/generated/` and `public/`. Both are generated, so they're gitignored.
- Each route in `src/routes/` says which windows it opens (`staticData.windows`). The root component renders the whole desktop (`src/os/OS.tsx`), and the window manager (`src/os/wm.tsx`) keeps windows from every page open at once. Links open windows instead of new pages, and the address bar follows the window in front.
- `src/os/desktop.ts` is a ui-sdk primitive for window geometry and desktop icons.
