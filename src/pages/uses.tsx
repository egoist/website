import { Show } from "solid-js"
import { Page } from "~/components/Page"
import usesHtml from "~/content/uses.html?raw"
import { useI18n } from "~/lib/i18n"

export function Uses() {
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
