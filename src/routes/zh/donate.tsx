import { createFileRoute } from "@tanstack/solid-router"
import { dictOf } from "~/lib/i18n"
import { seo } from "~/lib/seo"
import { Donate } from "~/pages/donate"
import { getSponsors } from "~/server/sponsors"

export const Route = createFileRoute("/zh/donate")({
  loader: () => getSponsors(),
  head: () => seo({ title: dictOf("zh").donate.title, og: "donate", path: "/donate", locale: "zh" }),
  component: () => <Donate sponsors={Route.useLoaderData()} />,
})
