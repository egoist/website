/**
 * The Worker. Each page lives at two addresses, /about in English and
 * /zh/about in Chinese, both prerendered as static files. A visitor who
 * reads Chinese (their choice, or their browser's when they haven't chosen)
 * and asks for an English address is redirected to its /zh twin; a /zh
 * address is always served as it is, since someone linked to it on purpose.
 * Files are served as they are; anything else (Donate, server functions,
 * unknown addresses) goes to the app.
 */
import { createServerEntry, createStartHandler, defaultStreamHandler } from "@tanstack/solid-start/server"
import { env } from "cloudflare:workers"
import { localeOfPath, localizePath, resolveLang } from "~/lib/locale"

const start = createStartHandler(defaultStreamHandler)

/** sent by the prerender, which must render pages rather than read last build's or be redirected */
const PRERENDER_HEADER = "x-prerender"
// the language only decides redirects for English addresses
const VARY = "Cookie, Accept-Language"

export default createServerEntry({
  async fetch(request, opts) {
    const url = new URL(request.url)
    const prerendering = request.headers.has(PRERENDER_HEADER)
    const isRead = request.method === "GET" || request.method === "HEAD"
    const isPage = isRead && !/\.[a-z0-9]+$/i.test(url.pathname) && !url.pathname.startsWith("/_serverFn")
    const english = isPage && localeOfPath(url.pathname) === "en"

    if (english && !prerendering) {
      const { locale } = resolveLang(request.headers.get("cookie"), request.headers.get("accept-language"))
      if (locale === "zh") {
        return new Response(null, {
          status: 302,
          headers: { Location: localizePath(url.pathname, "zh") + url.search, Vary: VARY },
        })
      }
    }

    let res: Response | undefined
    if (isRead && env.ASSETS && !prerendering) {
      const file = await env.ASSETS.fetch(request)
      if (file.status === 200 || file.status === 304) res = file
    }
    res ??= await start(request, opts)
    if (!english) return res
    // the same English address may redirect someone else
    const out = new Response(res.body, res)
    out.headers.append("Vary", VARY)
    return out
  },
})
