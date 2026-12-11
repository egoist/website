import { createFileRoute } from "@tanstack/solid-router"
import { docTitle, seo } from "~/lib/seo"

export const Route = createFileRoute("/uses")({
  head: () =>
    seo({
      title: "Uses",
      description: "A living document of the tools, software, and hardware I use for development",
      og: "uses",
    }),
  staticData: {
    windows: () => [{ id: "uses", kind: "uses", title: "Uses.txt", url: "/uses", docTitle: docTitle("Uses") }],
  },
  component: () => null,
})
