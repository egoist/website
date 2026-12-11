import { createFileRoute } from "@tanstack/solid-router"
import { docTitle, seo } from "~/lib/seo"
import { getPost, type Post } from "~/server/content"

export const Route = createFileRoute("/$slug")({
  loader: ({ params }) => getPost({ data: params.slug }),
  head: ({ loaderData }) =>
    loaderData
      ? seo({
          title: loaderData.title,
          description: loaderData.description,
          og: loaderData.slug,
          type: loaderData.isPage ? "website" : "article",
        })
      : {},
  staticData: {
    windows: (post: Post | undefined) =>
      post
        ? [
            {
              id: `post:${post.slug}`,
              kind: "post",
              title: post.isPage ? `${post.title}.txt` : post.title,
              url: `/${post.slug}`,
              docTitle: docTitle(post.title),
              data: post,
            },
          ]
        : [],
  },
  component: () => null,
})
