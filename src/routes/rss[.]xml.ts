import { createFileRoute } from "@tanstack/solid-router"
import { site } from "~/config"
import type { Post } from "~/server/content"

const esc = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;")

export const Route = createFileRoute("/rss.xml")({
  server: {
    handlers: {
      GET: async () => {
        const posts = ((await import("~/generated/posts.json")).default as Post[]).filter(
          (p) => p.date && !p.isPage,
        )
        const items = posts
          .map(
            (p) => `    <item>
      <title>${esc(p.title)}</title>
      <link>${site.url}/${p.slug}</link>
      <guid isPermaLink="true">${site.url}/${p.slug}</guid>
      <pubDate>${new Date(p.date!).toUTCString()}</pubDate>${p.description ? `\n      <description>${esc(p.description)}</description>` : ""}
    </item>`,
          )
          .join("\n")
        const xml = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0">
  <channel>
    <title>${esc(site.title)}</title>
    <description>${esc(site.description)}</description>
    <link>${site.url}/</link>
${items}
  </channel>
</rss>
`
        return new Response(xml, {
          headers: {
            "content-type": "application/xml; charset=utf-8",
            "cache-control": "public, max-age=3600",
          },
        })
      },
    },
  },
})
