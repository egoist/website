import { createFileRoute } from "@tanstack/solid-router"
import { getHome } from "~/lib/content"
import { seo } from "~/lib/seo"
import { Home } from "~/pages/home"

export const Route = createFileRoute("/")({
  loader: () => getHome(),
  head: () => seo({ og: "index", path: "/", locale: "en" }),
  component: () => <Home data={Route.useLoaderData()} />,
})
