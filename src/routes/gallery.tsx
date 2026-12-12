import { createFileRoute } from "@tanstack/solid-router"
import { getGallery } from "~/lib/content"
import { dictOf } from "~/lib/i18n"
import { seo } from "~/lib/seo"
import { GalleryPage } from "~/pages/gallery"

export const Route = createFileRoute("/gallery")({
  loader: () => getGallery(),
  head: () =>
    seo({ title: dictOf("en").gallery.title, description: "低空飞行的图片", og: "gallery", path: "/gallery", locale: "en" }),
  component: () => <GalleryPage items={Route.useLoaderData()} />,
})
