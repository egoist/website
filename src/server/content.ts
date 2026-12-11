import { notFound } from "@tanstack/solid-router"
import { createServerFn } from "@tanstack/solid-start"

/**
 * Content is compiled at build time (scripts/build-content.ts) into JSON that
 * ships inside the Worker. These server functions hand out just the slice a
 * window needs, so post bodies never land in the client bundle.
 */

export type PostMeta = {
  slug: string
  title: string
  date: string | null
  description: string | null
  lang: string | null
  isPage: boolean
  minutes: number
}

export type Post = PostMeta & { html: string }

export type GalleryItem = {
  id: string
  file: string
  alt: string
  caption: string
  width: number
  height: number
  tint: string
  lqip: string
  thumb: { src: string; srcset: string }
  full: { src: string; srcset: string }
}

const loadPosts = async () => (await import("~/generated/posts.json")).default as Post[]
const loadGallery = async () => (await import("~/generated/gallery.json")).default as GalleryItem[]

export const getHome = createServerFn().handler(async () => {
  const posts = await loadPosts()
  const gallery = await loadGallery()
  return {
    posts: posts.filter((p) => p.date && !p.isPage).map(({ html: _, ...meta }) => meta),
    galleryCount: gallery.length,
  }
})

export const getPost = createServerFn()
  .validator((slug: string) => slug)
  .handler(async ({ data: slug }) => {
    const post = (await loadPosts()).find((p) => p.slug === slug)
    if (!post) throw notFound()
    return post
  })

export const getGallery = createServerFn().handler(() => loadGallery())

export const getStats = createServerFn().handler(async () => {
  const [posts, gallery] = await Promise.all([loadPosts(), loadGallery()])
  return { posts: posts.filter((p) => p.date && !p.isPage).length, images: gallery.length }
})
