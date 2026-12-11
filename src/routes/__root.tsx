/// <reference types="vite/client" />
import { HeadContent, Scripts, createRootRoute } from "@tanstack/solid-router"
import type { JSX } from "@solidjs/web"
import { site } from "~/config"
import { OS } from "~/os/OS"
import { getLang, htmlLangOf } from "~/os/i18n"
import appCss from "~/styles/app.css?url"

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
      { rel: "icon", href: "/favicon_v3.jpeg", type: "image/jpeg", sizes: "80x80" },
      { rel: "alternate", type: "application/rss+xml", title: "RSS Feed for EGOIST's Blog", href: `${site.url}/rss.xml` },
    ],
  }),
  // the language only needs reading once per page load; switching is client-side
  loader: () => getLang(),
  shouldReload: false,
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
