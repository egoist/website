import { site } from "~/config"

/** title, description and the Open Graph image made at build time */
export function seo(opts: { title?: string; description?: string | null; og: string; type?: "website" | "article" }) {
  const title = opts.title ? `${opts.title} - ${site.title}` : site.title
  const description = opts.description || site.description
  const image = `${site.url}/og/${opts.og}.png`
  return {
    meta: [
      { title },
      { name: "description", content: description },
      { property: "og:title", content: opts.title || site.title },
      { property: "og:description", content: description },
      { property: "og:type", content: opts.type ?? "website" },
      { property: "og:image", content: image },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "twitter:image", content: image },
    ],
  }
}

export const docTitle = (title?: string) => (title ? `${title} - ${site.title}` : site.title)
