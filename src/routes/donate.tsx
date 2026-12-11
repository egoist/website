import { createFileRoute } from "@tanstack/solid-router"
import { docTitle, seo } from "~/lib/seo"
import { getSponsors } from "~/server/sponsors"

export const Route = createFileRoute("/donate")({
  loader: () => getSponsors(),
  head: () => seo({ title: "Donate", og: "donate" }),
  staticData: {
    windows: (sponsors) => [
      { id: "donate", kind: "donate", title: "Donate", url: "/donate", docTitle: docTitle("Donate"), data: sponsors },
    ],
  },
  component: () => null,
})
