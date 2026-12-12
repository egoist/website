import type { Accessor } from "solid-js"
import { Gallery } from "~/components/Gallery"
import { Page } from "~/components/Page"
import type { GalleryItem } from "~/lib/content"
import { useI18n } from "~/lib/i18n"

export function GalleryPage(props: { items: Accessor<GalleryItem[]> }) {
  const i18n = useI18n()
  return (
    <Page title={i18n.t().gallery.title}>
      <Gallery items={props.items()} />
    </Page>
  )
}
