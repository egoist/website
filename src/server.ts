/**
 * The Worker. Pages are prerendered at build time twice, in English and
 * in Chinese (under /zh, see vite.config.ts). For each page request, serve
 * the build in the visitor's language at the address they asked for. Other
 * files are served as they are; anything that isn't a file (Donate, server
 * functions, unknown addresses) goes to the app.
 */
import { createServerEntry, createStartHandler, defaultStreamHandler } from "@tanstack/solid-start/server"
import { env } from "cloudflare:workers"
import { resolveLang } from "~/lib/locale"

const start = createStartHandler(defaultStreamHandler)

/** sent by the prerender, which must render pages rather than read last build's */
const PRERENDER_HEADER = "x-prerender"

const ZH = /^\/zh(\/|$)/

export default createServerEntry({
  async fetch(request, opts) {
    const url = new URL(request.url)
    const prerendering = request.headers.has(PRERENDER_HEADER)
    // the Chinese builds are only ever served in place of the English ones
    if (ZH.test(url.pathname) && !prerendering) return new Response("Not found", { status: 404 })

    if ((request.method === "GET" || request.method === "HEAD") && env.ASSETS && !prerendering) {
      const isPage = !/\.[a-z0-9]+$/i.test(url.pathname)
      let path = url.pathname
      if (isPage) {
        const { locale } = resolveLang(request.headers.get("cookie"), request.headers.get("accept-language"))
        if (locale === "zh") path = `/zh${path === "/" ? "" : path}`
      }
      const file = await env.ASSETS.fetch(new Request(new URL(path + url.search, url), request))
      if (file.status === 200 || file.status === 304) {
        if (!isPage) return file
        const res = new Response(file.body, file)
        // the same address answers in two languages
        res.headers.append("Vary", "Cookie, Accept-Language")
        return res
      }
    }

    return start(request, opts)
  },
})
