import { createFileRoute } from "@tanstack/solid-router"
import { getPost } from "~/lib/content"
import { seo } from "~/lib/seo"
import { PostPage } from "~/pages/post"
import { NotFound } from "../__root"

export const Route = createFileRoute("/zh/$slug")({
  loader: ({ params }) => getPost(params.slug),
  head: ({ loaderData }) =>
    loaderData
      ? seo({
          title: loaderData.title,
          description: loaderData.description,
          og: loaderData.slug,
          type: loaderData.isPage ? "website" : "article",
          path: `/${loaderData.slug}`,
          locale: "zh",
        })
      : {},
  component: () => <PostPage post={Route.useLoaderData()} />,
  notFoundComponent: NotFound,
})
