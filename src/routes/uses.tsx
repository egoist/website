import { createFileRoute } from "@tanstack/solid-router"
import { Show } from "solid-js"
import { Page } from "~/components/Page"
import usesHtml from "~/content/uses.html?raw"
import { useI18n } from "~/lib/i18n"
import { seo } from "~/lib/seo"

export const Route = createFileRoute("/uses")({
  head: () =>
    seo({
      title: "Uses",
      description: "A living document of the tools, software, and hardware I use for development",
      og: "uses",
    }),
  component: Uses,
})

function Uses() {
  const i18n = useI18n()
  const t = () => i18n.t().uses
  return (
    <Page title={t().title}>
      <Show when={t().note}>
        <p class="mb-5 text-sm text-faint">{t().note}</p>
      </Show>
      {/* the list itself is only written in English */}
      <div class="prose" lang="en" innerHTML={usesHtml} />
    </Page>
  )
}
