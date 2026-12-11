import { formatShortcut } from "@ui-sdk/core/shortcuts"
import { usePart } from "@ui-sdk/solid/primitive"
import { createSignal, onSettled, untrack } from "solid-js"
import { desktop } from "./desktop"
import { useI18n } from "./i18n"
import { winTitle } from "./titles"
import type { Win } from "./types"
import { CLOSE_SHORTCUT, useWM } from "./wm"
import { windowViews } from "./windows"

/** a window's frame: title bar with close and zoom boxes, body, grow box */
export function Window(props: { win: Win }) {
  const wm = useWM()
  const id = untrack(() => props.win.id)
  const View = windowViews[untrack(() => props.win.kind)]
  const titleId = `win-${id.replace(/[^a-z0-9-]/gi, "-")}`
  let el: HTMLElement | undefined

  onSettled(() => {
    if (!untrack(() => props.win.measured) && el) wm.measure(id, el)
  })

  const active = () => wm.store.active === id

  return usePart(
    wm.handle,
    "window",
    () => ({ value: id }),
    {
      ref: (node: HTMLElement) => (el = node),
      get class() {
        return [
          "win",
          `win--${props.win.kind}`,
          {
            "is-active": active(),
            "is-shaded": props.win.shaded,
            "is-auto": !props.win.measured,
            "is-minimized": props.win.minimized,
          },
        ]
      },
      get style() {
        return { "z-index": String(props.win.z), "--seq": String(props.win.seq) }
      },
      "data-win": id,
      "aria-labelledby": titleId,
      tabindex: "-1",
      // a press anywhere brings the window forward, except on its close and
      // minimize boxes: those shouldn't flash a window behind to the front first
      onPointerDown: (e: PointerEvent) => {
        if (!active() && !(e.target as Element).closest(".win-close, .win-min")) wm.focus(id)
      },
      onFocusIn: (e: FocusEvent) => {
        if (!active() && !(e.target as Element).closest(".win-close, .win-min")) wm.focus(id)
      },
      get children() {
        return (
        <>
          <TitleBar win={props.win} titleId={titleId} />
          <View win={props.win} />
          {props.win.resizable !== false && !props.win.width && <Grow id={id} />}
        </>
        )
      },
    } as any,
    "section",
  )
}

function TitleBar(props: { win: Win; titleId: string }) {
  const wm = useWM()
  const i18n = useI18n()
  const title = () => winTitle(props.win, i18n.t())
  // ⌥W on a Mac, Alt+W elsewhere: only the browser knows which, so it's
  // written in once the page has mounted rather than guessed on the server
  const [keys, setKeys] = createSignal("", { ownedWrite: true })
  onSettled(() => {
    setKeys(formatShortcut(CLOSE_SHORTCUT))
  })
  const closeLabel = () => (keys() ? `${i18n.t().close(title())} (${keys()})` : i18n.t().close(title()))
  return usePart(
    desktop,
    "titlebar",
    () => ({ value: props.win.id }),
    {
      class: "win-bar",
      onDblClick: (e: MouseEvent) => {
        if (!(e.target as HTMLElement).closest("button")) wm.toggleShade(props.win.id)
      },
      get children() {
        return (
        <>
          {/* zoom on the left, close on the right, in reading order for Tab */}
          <button
            type="button"
            class="win-box win-zoom"
            aria-label={i18n.t().zoom(title())}
            title={i18n.t().zoom(title())}
            onClick={() => wm.toggleZoom(props.win.id)}
          />
          <h2 class="win-title" id={props.titleId}>
            <span>{title()}</span>
          </h2>
          <button
            type="button"
            class="win-box win-min"
            aria-label={i18n.t().minimize(title())}
            title={i18n.t().minimize(title())}
            onClick={() => wm.minimize(props.win.id)}
          >
            <svg class="win-x" viewBox="0 0 9 9" shape-rendering="crispEdges" aria-hidden="true">
              <path fill="currentColor" d="M0 6h9v2H0z" />
            </svg>
          </button>
          <button
            type="button"
            class="win-box win-close"
            aria-label={i18n.t().close(title())}
            title={closeLabel()}
            onClick={() => wm.close(props.win.id)}
          >
            <svg class="win-x" viewBox="0 0 9 9" shape-rendering="crispEdges" aria-hidden="true">
              <path
                fill="currentColor"
                d="M0 0h2v1H0zM7 0h2v1H7zM1 1h2v1H1zM6 1h2v1H6zM2 2h2v1H2zM5 2h2v1H5zM3 3h3v3H3zM2 6h2v1H2zM5 6h2v1H5zM1 7h2v1H1zM6 7h2v1H6zM0 8h2v1H0zM7 8h2v1H7z"
              />
            </svg>
          </button>
        </>
        )
      },
    } as any,
    "header",
  )
}

function Grow(props: { id: string }) {
  const i18n = useI18n()
  return usePart(
    desktop,
    "grow",
    () => ({ value: props.id }),
    {
      class: "win-grow",
      get "aria-label"() {
        return i18n.t().resize
      },
    } as any,
    "button",
  )
}
