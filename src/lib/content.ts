import { notFound } from "@tanstack/solid-router"

/**
 * Content is compiled at build time (scripts/build-content.ts) into JSON.
 * It's static, so loaders read it wherever they run: on the server for the
 * first page, and in the browser after that, from a lazily loaded, cached
 * chunk instead of a round trip to the Worker on every click.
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

export async function getHome() {
  const [posts, gallery] = await Promise.all([loadPosts(), loadGallery()])
  return {
    posts: posts.filter((p) => p.date && !p.isPage).map(({ html: _, ...meta }) => meta),
    galleryCount: gallery.length,
  }
}

export async function getPost(slug: string) {
  const post = (await loadPosts()).find((p) => p.slug === slug)
  if (!post) throw notFound()
  return post
}

export const getGallery = () => loadGallery()

export async function getStats() {
  const [posts, gallery] = await Promise.all([loadPosts(), loadGallery()])
  return { posts: posts.filter((p) => p.date && !p.isPage).length, images: gallery.length }
}

/** fetch the content chunks ahead of the first click, once the page is idle */
export function warmContent() {
  void loadPosts()
  void loadGallery()
}
