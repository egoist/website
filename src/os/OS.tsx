import { registerShortcut } from "@ui-sdk/core/shortcuts"
import { usePart } from "@ui-sdk/solid/primitive"
import { For, onSettled, untrack } from "solid-js"
import { useRouter } from "@tanstack/solid-router"
import { warmContent } from "~/lib/content"
import { desktop } from "./desktop"
import { Dock } from "./Dock"
import { Glyph } from "./Glyph"
import { createI18n, I18nProvider, useI18n, type LangPref, type Locale } from "./i18n"
import { MenuBar } from "./MenuBar"
import { Window } from "./Window"
import { CLOSE_SHORTCUT, createWM, desktopIcons, HELP_SHORTCUT, useWM, WMProvider } from "./wm"
import { shortcutsSpec } from "./windows/system"

/** the whole OS: menu bar, desktop and dock */
export function OS(props: { lang?: { pref: LangPref; locale: Locale } }) {
  const i18n = createI18n(untrack(() => props.lang) ?? { pref: "auto", locale: "en" })
  return (
    <I18nProvider value={i18n}>
      <Desktop />
    </I18nProvider>
  )
}

function Desktop() {
  const wm = createWM()

  // Option+W (Alt+W) closes the front window. Command/Ctrl+W belongs to the
  // browser, which closes the tab and won't let a page take it.
  onSettled(() => {
    const off = [
      registerShortcut(CLOSE_SHORTCUT, () => wm.closeActive(), { description: "Close window" }),
      // ? lists every shortcut, the way many apps do; it waits while you type
      registerShortcut(HELP_SHORTCUT, () => wm.openLocal(shortcutsSpec), { description: "Keyboard shortcuts" }),
    ]
    return () => off.forEach((unregister) => unregister())
  })

  // posts, the gallery and every route are static chunks; have them ready
  // before the first click
  const router = useRouter()
  onSettled(() => {
    const idle = window.requestIdleCallback ?? ((fn: () => void) => setTimeout(fn, 1500))
    idle(() => {
      warmContent()
      for (const route of Object.values(router.routesById)) void router.loadRouteChunk(route)?.catch(() => {})
    })
  })

  // links anywhere (menu bar, post bodies) open as windows instead of pages
  onSettled(() => {
    const onClick = (e: MouseEvent) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return
      const a = (e.target as HTMLElement).closest<HTMLAnchorElement>("a[href]")
      if (!a || (a.target && a.target !== "_self") || a.hasAttribute("download")) return
      const url = new URL(a.href)
      if (url.origin !== location.origin) return
      if (/\.[a-z0-9]+$/i.test(url.pathname)) return // files: rss.xml, images, videos
      if (url.pathname === location.pathname && url.hash) return // in-page anchors
      e.preventDefault()
      wm.navigateTo(url.pathname + url.hash, { from: a, focus: a.dataset.focus })
    }
    document.addEventListener("click", onClick)
    return () => document.removeEventListener("click", onClick)
  })

  return (
    <WMProvider value={wm}>
      <MenuBar />
      <Surface />
      <Dock />
    </WMProvider>
  )
}

function Surface() {
  const wm = useWM()
  return usePart(
    wm.handle,
    "root",
    undefined,
    {
      class: "desktop",
      ref: (el: HTMLElement) => wm.mount(el),
      get "data-ready"() {
        return wm.ready() ? "" : undefined
      },
      onPointerDown: (e: PointerEvent) => {
        if (e.target === e.currentTarget) wm.deactivate()
      },
      get children() {
        return (
        <>
          <div class="windows">
            <For each={wm.store.wins}>{(win) => <Window win={win} />}</For>
          </div>
          <Icons />
          {usePart(desktop, "lasso", undefined, { class: "band" } as any, "div")}
          <div class="zoom-layer" ref={(el: HTMLElement) => wm.mountZoomLayer(el)} aria-hidden="true" />
        </>
        )
      },
    } as any,
    "main",
  )
}

function Icons() {
  const wm = useWM()
  const i18n = useI18n()
  let pointer = "mouse"
  return usePart(
    desktop,
    "icons",
    undefined,
    {
      class: "icons",
      get "aria-label"() {
        return i18n.t().desktop
      },
      get children() {
        return (
        <For each={desktopIcons}>
          {(icon) =>
            usePart(
              desktop,
              "icon",
              () => ({ value: icon.id }),
              {
                class: "icon",
                "data-icon": icon.id,
                get "aria-label"() {
                  return i18n.t().icons[icon.id] ?? icon.label
                },
                onPointerDown: (e: PointerEvent) => (pointer = e.pointerType),
                onClick: (e: MouseEvent) => {
                  // one tap opens on touch screens; a mouse needs a double-click
                  if (pointer !== "mouse")
                    wm.navigateTo(icon.href, { focus: icon.focus, from: e.currentTarget as Element })
                },
                get children() {
                  return (
                  <>
                    <Glyph name={icon.glyph} class="icon-img" />
                    <span class="icon-label">{i18n.t().icons[icon.id] ?? icon.label}</span>
                  </>
                  )
                },
              } as any,
              "div",
            )
          }
        </For>
        )
      },
    } as any,
    "div",
  )
}
