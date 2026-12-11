import { createFileRoute } from "@tanstack/solid-router"
import { Gallery } from "~/components/Gallery"
import { Page } from "~/components/Page"
import { getGallery } from "~/lib/content"
import { useI18n } from "~/lib/i18n"
import { seo } from "~/lib/seo"

export const Route = createFileRoute("/gallery")({
  loader: () => getGallery(),
  head: () => seo({ title: "Gallery", description: "低空飞行的图片", og: "gallery" }),
  component: GalleryPage,
})

function GalleryPage() {
  const items = Route.useLoaderData()
  const i18n = useI18n()
  return (
    <Page title={i18n.t().gallery.title}>
      <Gallery items={items()} />
    </Page>
  )
}
