import { createFileRoute } from "@tanstack/solid-router"
import { dictOf } from "~/lib/i18n"
import { seo } from "~/lib/seo"
import { Uses } from "~/pages/uses"

const t = dictOf("zh").uses

export const Route = createFileRoute("/zh/uses")({
  head: () => seo({ title: t.title, description: t.description, og: "uses", path: "/uses", locale: "zh" }),
  component: Uses,
})
