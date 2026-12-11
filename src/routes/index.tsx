import { createFileRoute } from "@tanstack/solid-router"
import { docTitle, seo } from "~/lib/seo"
import { getHome } from "~/server/content"

export const Route = createFileRoute("/")({
  loader: () => getHome(),
  head: () => seo({ og: "index" }),
  staticData: {
    // a page's windows stack in this order, the last one in front
    windows: (data) => [
      {
        id: "writing",
        kind: "writing",
        title: `Writing — ${data?.posts.length ?? 0} items`,
        url: "/",
        docTitle: docTitle(),
        data,
      },
      { id: "me", kind: "me", title: "me.png", url: "/", docTitle: docTitle(), width: 250 },
      { id: "welcome", kind: "welcome", title: "Welcome.txt", url: "/", docTitle: docTitle(), data },
    ],
  },
  component: () => null,
})
