import { createFileRoute } from "@tanstack/solid-router"
import { docTitle, seo } from "~/lib/seo"
import { getGallery } from "~/server/content"

export const Route = createFileRoute("/gallery")({
  loader: () => getGallery(),
  head: () => seo({ title: "Gallery", description: "低空飞行的图片", og: "gallery" }),
  staticData: {
    windows: (items) => [
      {
        id: "gallery",
        kind: "gallery",
        title: `Gallery — ${items?.length ?? 0} items`,
        url: "/gallery",
        docTitle: docTitle("Gallery"),
        data: items,
      },
    ],
  },
  component: () => null,
})
