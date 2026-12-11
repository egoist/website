/// <reference types="vite/client" />
import { HeadContent, Outlet, Scripts, createRootRoute, useLocation, useRouter } from "@tanstack/solid-router"
import type { JSX } from "@solidjs/web"
import { onSettled, untrack } from "solid-js"
import { site } from "~/config"
import { Header } from "~/components/Header"
import { Footer, Page } from "~/components/Page"
import { warmContent } from "~/lib/content"
import { createI18n, getLang, htmlLangOf, I18nProvider, LANG_CHECK_SCRIPT, useI18n } from "~/lib/i18n"
import appCss from "~/styles/app.css?url"
// the same files app.css points at; preloading starts them with the CSS
// instead of after it, which on a slow link is a whole round trip sooner
import inter from "@fontsource-variable/inter/files/inter-latin-wght-normal.woff2?url"
import geistMono from "@fontsource-variable/geist-mono/files/geist-mono-latin-wght-normal.woff2?url"

const preloadFonts = [inter, geistMono].map(
  (href) => ({ rel: "preload", href, as: "font", type: "font/woff2", crossorigin: "anonymous" }) as const,
)

export const Route = createRootRoute({
  head: () => ({
    meta: [
      { charset: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1" },
      { name: "theme-color", content: "#fafaf9", media: "(prefers-color-scheme: light)" },
      { name: "theme-color", content: "#111110", media: "(prefers-color-scheme: dark)" },
      { property: "og:site_name", content: site.title },
      { name: "google-adsense-account", content: "ca-pub-4882368575250522" },
    ],
    links: [
      { rel: "stylesheet", href: appCss },
      ...preloadFonts,
      { rel: "icon", href: "/favicon_v3.jpeg", type: "image/jpeg", sizes: "80x80" },
      { rel: "alternate", type: "application/rss+xml", title: "RSS Feed for EGOIST's Blog", href: `${site.url}/rss.xml` },
    ],
  }),
  // the language only needs reading once per page load; switching is client-side
  loader: () => getLang(),
  shouldReload: false,
  shellComponent: RootDocument,
  component: Root,
  notFoundComponent: NotFound,
})

function Root() {
  const lang = Route.useLoaderData()
  const i18n = createI18n(untrack(() => lang()) ?? { pref: "auto", locale: "en" })
  const router = useRouter()

  onSettled(() => {
    i18n.sync()
    document.documentElement.classList.remove("lang-pending")

    // posts, the gallery and every route are static chunks; have them ready
    // before the first click
    const idle = window.requestIdleCallback ?? ((fn: () => void) => setTimeout(fn, 1500))
    idle(() => {
      warmContent()
      for (const route of Object.values(router.routesById)) void router.loadRouteChunk(route)?.catch(() => {})
    })

    // links inside a post's HTML stay in the app instead of reloading the page
    const onClick = (e: MouseEvent) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return
      const a = (e.target as HTMLElement).closest<HTMLAnchorElement>(".prose a[href]")
      if (!a || (a.target && a.target !== "_self") || a.hasAttribute("download")) return
      const url = new URL(a.href)
      if (url.origin !== location.origin) return
      if (/\.[a-z0-9]+$/i.test(url.pathname)) return // files: rss.xml, images, videos
      if (url.pathname === location.pathname && url.hash) return // in-page anchors
      e.preventDefault()
      void router.navigate({ href: url.pathname + url.search + url.hash })
    }
    document.addEventListener("click", onClick)
    return () => document.removeEventListener("click", onClick)
  })

  return (
    <I18nProvider value={i18n}>
      {/* the page warms to the color of the project or image you hover */}
      <div class="ambient" aria-hidden="true" />
      <div class="mx-auto max-w-page px-5 pt-10 pb-16 sm:pt-16">
        <Header />
        <Outlet />
        <Footer />
      </div>
    </I18nProvider>
  )
}

/** an address nothing lives at, inside the usual page */
export function NotFound() {
  const i18n = useI18n()
  const location = useLocation()
  const t = () => i18n.t().notFound
  return (
    <Page title={t().title}>
      <div class="prose">
        <p class="text-muted">{t().text(location().pathname)}</p>
        <p>
          <a href="/">{t().home}</a>
        </p>
      </div>
    </Page>
  )
}

function RootDocument(props: { children: JSX.Element }) {
  const lang = Route.useLoaderData()
  return (
    <html lang={htmlLangOf(lang()?.locale ?? "en")}>
      <head>
        {/* before the page paints: gallery tiles wait, hidden, for their
            entrance instead of showing and then vanishing */}
        <script innerHTML={`document.documentElement.classList.add("gl-js")`} />
        <script innerHTML={LANG_CHECK_SCRIPT} />
        <HeadContent />
      </head>
      <body>
        {props.children}
        <Scripts />
        {import.meta.env.PROD && <script defer data-domain="egoist.dev" src="https://tt.egoist.dev/js/script.js" />}
      </body>
    </html>
  )
}
