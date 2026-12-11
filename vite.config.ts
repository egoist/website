import { defineConfig } from "vite"
import { cloudflare } from "@cloudflare/vite-plugin"
import { tanstackStart } from "@tanstack/solid-start/plugin/vite"
import viteSolid from "@solidjs/vite-plugin"
import tailwindcss from "@tailwindcss/vite"

// Solid's runtime is only found once the first page renders. Discovering it
// then re-optimizes mid-request, and that request ends up with two copies of
// Solid ("Context can only be accessed under a reactive root"). Listing it up
// front puts it in the first optimize pass.
const solid = ["solid-js", "@solidjs/web"]

export default defineConfig({
  server: { port: 4329 },
  resolve: { tsconfigPaths: true },
  optimizeDeps: { include: solid },
  environments: {
    ssr: { optimizeDeps: { include: solid } },
  },
  plugins: [
    cloudflare({ viteEnvironment: { name: "ssr" } }),
    tanstackStart({
      // Every page is built once, as plain HTML that Cloudflare serves as a
      // static file, found by following links from the home page. Donate
      // stays rendered on request so its sponsor list is live, and /thanks
      // is a redirect, not a page.
      prerender: {
        enabled: true,
        crawlLinks: true,
        // about.html, not about/index.html: Cloudflare serves /about from it
        // as is, instead of redirecting to /about/
        autoSubfolderIndex: false,
        // pages and the feed, not the images that gallery tiles link to
        filter: ({ path }) =>
          !["/donate", "/thanks"].includes(path) && (path === "/rss.xml" || !/\.[a-z0-9]+$/i.test(path)),
      },
    }),
    // solid's plugin has to come after start's
    viteSolid({ ssr: true }),
    tailwindcss(),
  ],
})
