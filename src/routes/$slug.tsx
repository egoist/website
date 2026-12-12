import { createFileRoute } from "@tanstack/solid-router"
import { getPost } from "~/lib/content"
import { seo } from "~/lib/seo"
import { PostPage } from "~/pages/post"
import { NotFound } from "./__root"

export const Route = createFileRoute("/$slug")({
  loader: ({ params }) => getPost(params.slug),
  head: ({ loaderData }) =>
    loaderData
      ? seo({
          title: loaderData.title,
          description: loaderData.description,
          og: loaderData.slug,
          type: loaderData.isPage ? "website" : "article",
          path: `/${loaderData.slug}`,
          locale: "en",
        })
      : {},
  component: () => <PostPage post={Route.useLoaderData()} />,
  notFoundComponent: NotFound,
})
