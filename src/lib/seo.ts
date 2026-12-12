import { site } from "~/config"
import { localizePath, type Locale } from "~/lib/locale"

/**
 * Title, description and the Open Graph image made at build time, plus where
 * the page lives in each language. `path` is the English address.
 */
export function seo(opts: {
  title?: string
  description?: string | null
  og: string
  type?: "website" | "article"
  path: string
  locale: Locale
}) {
  const title = opts.title ? `${opts.title} - ${site.title}` : site.title
  const description = opts.description || site.description
  const image = `${site.url}/og/${opts.og}.png`
  const url = (locale: Locale) => site.url + localizePath(opts.path, locale)
  return {
    meta: [
      { title },
      { name: "description", content: description },
      { property: "og:title", content: opts.title || site.title },
      { property: "og:description", content: description },
      { property: "og:type", content: opts.type ?? "website" },
      { property: "og:url", content: url(opts.locale) },
      { property: "og:locale", content: opts.locale === "zh" ? "zh_CN" : "en_US" },
      { property: "og:image", content: image },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "twitter:image", content: image },
    ],
    links: [
      { rel: "canonical", href: url(opts.locale) },
      { rel: "alternate", hreflang: "en", href: url("en") },
      { rel: "alternate", hreflang: "zh-CN", href: url("zh") },
      { rel: "alternate", hreflang: "x-default", href: url("en") },
    ],
  }
}
