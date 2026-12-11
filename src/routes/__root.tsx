/// <reference types="vite/client" />
import { HeadContent, Scripts, createRootRoute } from "@tanstack/solid-router"
import type { JSX } from "@solidjs/web"
import { site } from "~/config"
import { OS } from "~/os/OS"
import { getLang, htmlLangOf } from "~/os/i18n"
import appCss from "~/styles/app.css?url"
import fonts from "~/generated/fonts.json"
// the same files app.css points at; preloading starts them with the CSS
// instead of after it, which on a slow link is a whole round trip sooner
import pixelify400 from "@fontsource/pixelify-sans/files/pixelify-sans-latin-400-normal.woff2?url"
import pixelify500 from "@fontsource/pixelify-sans/files/pixelify-sans-latin-500-normal.woff2?url"
import pixelify600 from "@fontsource/pixelify-sans/files/pixelify-sans-latin-600-normal.woff2?url"
import pixelify700 from "@fontsource/pixelify-sans/files/pixelify-sans-latin-700-normal.woff2?url"
import silkscreen400 from "@fontsource/silkscreen/files/silkscreen-latin-400-normal.woff2?url"
import silkscreen700 from "@fontsource/silkscreen/files/silkscreen-latin-700-normal.woff2?url"
import vt323 from "@fontsource/vt323/files/vt323-latin-400-normal.woff2?url"

const preloadFonts = [
  pixelify400,
  pixelify500,
  pixelify600,
  pixelify700,
  silkscreen400,
  silkscreen700,
  vt323,
  // the Writing list's Chinese titles use it on every visit
  fonts.cjk,
].map((href) => ({ rel: "preload", href, as: "font", type: "font/woff2", crossorigin: "anonymous" }) as const)

export const Route = createRootRoute({
  head: () => ({
    meta: [
      { charset: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1, viewport-fit=cover" },
      { name: "theme-color", content: "#fdc50d" },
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
  // The server renders the document, <head> and meta (from every route's
  // loader and head), but not the desktop. Windows and icons are placed by
  // the screen size and where you left them, which only the browser knows,
  // so the browser draws them once, in place, instead of correcting the
  // server's guess after the page shows.
  ssr: "data-only",
  shellComponent: RootDocument,
  // every page is windows on one desktop; routes only say which windows
  component: Root,
  notFoundComponent: () => null,
})

function Root() {
  const lang = Route.useLoaderData()
  return <OS lang={lang()} />
}

function RootDocument(props: { children: JSX.Element }) {
  const lang = Route.useLoaderData()
  return (
    <html lang={htmlLangOf(lang()?.locale ?? "en")}>
      <head>
        <HeadContent />
      </head>
      <body class="os">
        {props.children}
        <Scripts />
        {import.meta.env.PROD && <script defer data-domain="egoist.dev" src="https://tt.egoist.dev/js/script.js" />}
      </body>
    </html>
  )
}
