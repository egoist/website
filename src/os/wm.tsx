/**
 * EgoistOS window manager.
 *
 * Routes describe the windows they open (route `staticData.windows`). The
 * window manager keeps every window that's open, wherever it came from, so
 * opening a post adds a window to the desktop instead of replacing the page.
 * The address bar follows whichever window is in front.
 */
import { isNotFound, useLocation, useMatches, useRouter } from "@tanstack/solid-router"
import { usePrimitive, type PrimitiveHandle } from "@ui-sdk/solid/primitive"
import {
  createContext,
  createEffect,
  createMemo,
  createSignal,
  createStore,
  onSettled,
  untrack,
  useContext,
} from "solid-js"
import { desktop, MIN_WINDOW, type Box, type Point } from "./desktop"
import type { Win, WinSpec } from "./types"

/** the desktop is the window under the menu bar */
const MENUBAR_H = 36
/**
 * The dock floats over the bottom of the desktop. Windows can be dragged
 * under it, but nothing is laid out there to begin with.
 */
const DOCK_ROOM = 92
// v3: earlier versions saved every open window whenever one moved, which
// pinned windows to odd places; start everyone fresh
const WIN_STORE = "egoistos:windows:v3"
const ICON_STORE = "egoistos:icons:v2"
/**
 * Phones work like phones: one app at a time, full screen, over a home screen
 * of icons. Opening something replaces what was open; closing it goes home.
 */
export const PHONE_QUERY = "(max-width: 767px)"
/** closes the front window. Command/Ctrl+W is the browser's: it closes the tab */
export const CLOSE_SHORTCUT = "alt+w"
/** opens the Keyboard Shortcuts window */
export const HELP_SHORTCUT = "?"

export type DesktopIcon = {
  id: string
  label: string
  glyph: "folder" | "doc" | "txt" | "gift"
  href: string
  /** which window of the page to bring forward */
  focus?: string
}

export const desktopIcons: DesktopIcon[] = [
  { id: "welcome", label: "Welcome.txt", glyph: "txt", href: "/", focus: "welcome" },
  { id: "writing", label: "Writing", glyph: "folder", href: "/", focus: "writing" },
  { id: "gallery", label: "Gallery", glyph: "folder", href: "/gallery" },
  { id: "uses", label: "Uses.txt", glyph: "txt", href: "/uses" },
  { id: "post:about", label: "About.txt", glyph: "txt", href: "/about" },
  { id: "donate", label: "Donate", glyph: "gift", href: "/donate" },
]

/* ------------------------------------------------------------------ */
/* layout                                                              */
/* ------------------------------------------------------------------ */

const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v))
/** room the icon column takes on the right of wide desktops */
const gutter = (W: number) => (W >= 1100 ? 150 : 0)
const SMALL_H = 200 // placeholder until a small window measures itself

function welcomeBox(W: number, H: number): Box {
  const A = W - gutter(W)
  return { x: 32, y: 24, width: clamp(A - 64, 320, 1010), height: clamp(H * 0.6, 320, 520) }
}

/**
 * Where a window opens when you haven't put it anywhere yourself. W and H are
 * the room above the dock. Like a real OS, a new window opens in the middle
 * of the screen, sized to fit; the home page's windows have places of their own.
 */
function defaultBox(spec: WinSpec, W: number, H: number): Box {
  const A = W - gutter(W)
  switch (spec.id) {
    case "welcome":
      return welcomeBox(W, H)
    // Welcome opens in front, so the others keep out from under it: me.png
    // beside it where there's room (peeking from behind its corner where
    // there isn't), Writing below it with its title bar in the clear
    case "me": {
      const wl = welcomeBox(W, H)
      return { x: clamp(wl.x + wl.width + 16, 16, A - 266), y: 60, width: 250, height: SMALL_H }
    }
    case "writing": {
      const wl = welcomeBox(W, H)
      const width = clamp(A * 0.58, 360, 680)
      const below = wl.y + wl.height + 16
      const height = clamp(H - below - 16, 240, 440)
      return { x: Math.max(16, A - width - 32), y: Math.min(below, Math.max(16, H - height - 16)), width, height }
    }
  }
  const center = (width: number, height: number, y = (H - height) / 2): Box => ({
    x: Math.max(8, Math.round((W - width) / 2)),
    y: Math.max(12, Math.round(y)),
    width,
    height,
  })
  if (spec.kind === "gallery") return center(Math.min(1240, W - 48), Math.min(H - 32, 960))
  // small windows (alerts, app info) sit a little above the middle, like dialogs
  if (spec.width) return center(Math.min(spec.width, W - 16), SMALL_H, H * 0.22)
  return center(Math.min(880, W - 32), Math.min(H - 32, 880))
}

/**
 * Two new windows never sit exactly on top of each other: if a window already
 * starts where this one would, step down and to the right until the spot is
 * free, the way an OS cascades new documents. It stays above the dock.
 */
function cascade(box: Box, taken: Box[], W: number, H: number): Box {
  const STEP = 28
  let { x, y } = box
  for (let i = 0; i < 12; i++) {
    if (!taken.some((t) => Math.abs(t.x - x) < 8 && Math.abs(t.y - y) < 8)) break
    x += STEP
    y += STEP
    // ran out of room: start again from the top left of the column
    if (x + Math.min(box.width, 240) > W || y + 120 > H) {
      x = Math.max(8, box.x - STEP * 3)
      y = 12 + (i % 3) * 10
    }
  }
  return { x, y, width: box.width, height: Math.min(box.height, Math.max(160, H - y - 8)) }
}

const ICON_W = 112
const ICON_H = 92

function iconPositions(W: number, H: number): Record<string, Point> {
  const rows = Math.max(1, Math.floor((H - 40) / ICON_H))
  const cols = Math.ceil(desktopIcons.length / rows)
  const out: Record<string, Point> = {}
  desktopIcons.forEach((icon, i) => {
    const col = Math.floor(i / rows)
    out[icon.id] = { x: W - 16 - (cols - col) * ICON_W, y: 16 + (i % rows) * ICON_H }
  })
  return out
}

/** keep enough of the title bar on screen to grab it again */
function fit(box: Box, W: number, H: number): Box {
  const width = Math.min(box.width, W - 8)
  const height = Math.min(box.height, H - 8)
  return {
    x: clamp(box.x, -(width - 96), W - 96),
    y: clamp(box.y, 0, H - 36),
    width,
    height,
  }
}

const read = <T,>(key: string, fallback: T): T => {
  try {
    const raw = localStorage.getItem(key)
    return raw ? (JSON.parse(raw) as T) : fallback
  } catch {
    return fallback
  }
}
const write = (key: string, value: unknown) => {
  try {
    localStorage.setItem(key, JSON.stringify(value))
  } catch {}
}

/* ------------------------------------------------------------------ */
/* the manager                                                         */
/* ------------------------------------------------------------------ */

export type WM = ReturnType<typeof createWM>
const WMContext = createContext<WM>()
export const useWM = () => useContext(WMContext)
export const WMProvider = WMContext

/**
 * Only ever made in the browser (the server renders the page's head, not the
 * desktop), so it lays windows out for the real screen, where you left them,
 * from the first frame.
 */
export function createWM() {
  const router = useRouter()
  const location = useLocation()
  const matches = useMatches()

  let topZ = 10
  let size = { W: document.documentElement.clientWidth, H: innerHeight - MENUBAR_H }
  let savedBoxes: Record<string, Box> = read(WIN_STORE, {})
  let savedIcons: Record<string, Point> = read(ICON_STORE, {})

  /** the windows the current route wants open, once its loaders have landed */
  const route = createMemo(() => {
    const ms = matches()
    // an address nothing lives at gets an alert instead of a page
    // (a loader's notFound() lands on the root match as its error)
    if (ms.some((m) => m.status === "notFound" || isNotFound(m.error))) {
      const path = ms.at(-1)!.pathname
      return {
        path,
        specs: [{ id: "missing", kind: "missing", title: "Alert", width: 420, data: path } as WinSpec],
      }
    }
    if (!ms.length || ms.some((m) => m.status !== "success")) return null
    return {
      path: ms.at(-1)!.pathname,
      specs: ms.flatMap((m) => m.staticData?.windows?.(m.loaderData) ?? []),
    }
  })
  const routeSpecs = () => route()?.specs ?? []
  /** the address bar, read from handlers and effects without subscribing */
  const currentPath = () => untrack(() => location().pathname)

  const [ready, setReady] = createSignal(false, { ownedWrite: true })
  const [phone, setPhone] = createSignal(matchMedia(PHONE_QUERY).matches, { ownedWrite: true })
  /**
   * On a phone, the window you last had open on each page. Several windows
   * share a page (Welcome, Writing and me.png are all /), so coming Back to
   * it reopens the one you were in, not just the page's first.
   */
  const lastOn = new Map<string, string>()

  // what a click asked for, picked up once its navigation lands
  let pending: { focus?: string; from?: DOMRect } = {}
  // a navigation we made ourselves to follow focus: don't open windows for it
  let following: string | null = null
  let zoomLayer: HTMLElement | undefined
  let desktopEl: HTMLElement | undefined

  const labels = new Map<string, string>()

  /** where a window goes: where you left it, or a fresh spot clear of `taken` */
  function boxFor(spec: WinSpec, taken: Box[] = []): Box {
    const saved = savedBoxes[spec.id]
    if (saved) return fit(saved, size.W, size.H)
    const room = { W: size.W, H: size.H - DOCK_ROOM }
    const base = defaultBox(spec, room.W, room.H)
    return fit(cascade(base, taken, room.W, room.H), size.W, size.H)
  }

  /**
   * A plain mirror of the open windows for the manager's own logic. Store
   * writes only become readable after Solid's batch flushes, so reading the
   * store back right after changing it would see the old windows.
   */
  const meta = new Map<string, Win>()
  let activeId: string | null = null
  let isReady = false

  const toWin = (spec: WinSpec): Win => {
    const win: Win = {
      ...spec,
      z: ++topZ,
      shaded: false,
      restore: null,
      measured: !spec.width,
      minimized: false,
    }
    meta.set(spec.id, { ...win })
    return win
  }

  // a phone opens just the page's front window
  const initial = untrack(phone) ? untrack(routeSpecs).slice(-1) : untrack(routeSpecs)
  const initialBoxes: Record<string, Box> = {}
  for (const spec of initial) {
    initialBoxes[spec.id] = boxFor(spec, Object.values(initialBoxes))
    labels.set(spec.id, spec.title)
  }
  const initialPositions = { ...iconPositions(size.W, size.H - DOCK_ROOM), ...savedIcons }

  activeId = initial.at(-1)?.id ?? null
  const [store, setStore] = createStore<{ wins: Win[]; active: string | null }>({
    wins: initial.map(toWin),
    active: activeId,
  })

  const handle = usePrimitive(desktop, () => ({
    initialBoxes,
    initialPositions,
    stacked: phone(),
    labelOf: (key: string) => labels.get(key),
    onArrangeWindows: (boxes: Record<string, Box>) => {
      // only the windows a person moved or resized; the rest keep opening fresh
      savedBoxes = { ...savedBoxes, ...boxes }
      write(WIN_STORE, savedBoxes)
    },
    onArrangeIcons: (positions: Record<string, Point>) => {
      savedIcons = positions
      write(ICON_STORE, savedIcons)
    },
    onOpen: (key: string, el: HTMLElement) => {
      const icon = desktopIcons.find((i) => i.id === key)
      if (icon) navigateTo(icon.href, { focus: icon.focus, from: el })
    },
  }))
  const api = () => handle.api

  const find = (id: string) => meta.get(id)
  const topmost = (except?: string) =>
    [...meta.values()]
      .filter((w) => w.id !== except && !w.minimized)
      .reduce<Win | undefined>((a, b) => (!a || b.z > a.z ? b : a), undefined)

  /** change one window, in the mirror and the store */
  function patch(id: string, change: Partial<Win>) {
    const win = meta.get(id)
    if (win) Object.assign(win, change)
    setStore((s) => {
      const w = s.wins.find((w) => w.id === id)
      if (w) Object.assign(w, change)
    })
  }

  /* --- opening ------------------------------------------------------ */

  function open(all: WinSpec[], opts: { focus?: string; from?: DOMRect } = {}) {
    // a phone shows one app: the one asked for, else the one you were in on
    // this page, else the page's front window; whatever was open makes way
    if (untrack(phone) && all.length) {
      const remembered = lastOn.get(currentPath())
      const want =
        all.find((s) => s.id === opts.focus) ?? all.find((s) => s.id === remembered) ?? all.at(-1)!
      for (const id of [...meta.keys()]) if (id !== want.id) dismiss(id)
      all = [want]
      opts = { ...opts, focus: want.id }
    }
    // asking for one window of a page (Writing, Welcome.txt) opens just that
    // one; landing on the page itself opens all of its windows
    const one = opts.focus ? all.filter((s) => s.id === opts.focus) : []
    const specs = one.length ? one : all
    if (!specs.length) return
    const boxes = { ...handle.state.boxes }
    const fresh: Win[] = []
    for (const spec of specs) {
      labels.set(spec.id, spec.title)
      if (find(spec.id)) continue
      boxes[spec.id] = boxFor(spec, Object.values(boxes))
      fresh.push(toWin(spec))
    }
    if (fresh.length) {
      api().setBoxes(boxes)
      setStore((s) => {
        s.wins.push(...fresh)
      })
      if (opts.from && isReady) zoomRects(opts.from, boxes[fresh.at(-1)!.id]!, "open")
    }
    // bring the whole page forward, the one asked for last
    const target = opts.focus ?? specs.at(-1)!.id
    for (const spec of specs) if (spec.id !== target) raise(spec.id)
    focus(target, { url: false })
  }

  function raise(id: string) {
    patch(id, { z: ++topZ })
  }

  /* --- focus and the address bar ------------------------------------ */

  function focus(id: string, opts: { url?: boolean } = {}) {
    const win = find(id)
    if (!win) return
    if (win.url) lastOn.set(win.url, id)
    // asking for a window that's in the dock brings it back out
    if (win.minimized) unminimize(id)
    if (activeId !== id || win.z !== topZ) raise(id)
    activeId = id
    setStore((s) => {
      s.active = id
    })
    if (opts.url !== false) follow(win)
    else if (win.docTitle && win.url === currentPath()) document.title = win.docTitle
  }

  /** put the front window's URL in the address bar, without reopening anything */
  function follow(win: Win) {
    if (!win.url) return
    if (win.docTitle) document.title = win.docTitle
    if (currentPath() === win.url) return
    following = win.url
    router.navigate({ href: win.url, replace: true })
  }

  function deactivate() {
    activeId = null
    setStore((s) => {
      s.active = null
    })
  }

  /** open a page's windows, through the router so loaders run and history works */
  function navigateTo(href: string, opts: { focus?: string; from?: Element | null } = {}) {
    pending = { focus: opts.focus, from: opts.from?.getBoundingClientRect() }
    const url = new URL(href, "http://egoist.local")
    if (url.pathname === currentPath()) {
      // same page: its windows may be closed, so open from what the route has
      open(untrack(routeSpecs), { focus: pending.focus, from: pending.from })
      pending = {}
      return
    }
    router.navigate({ href: url.pathname + url.hash })
  }

  /** OS windows that don't belong to a page */
  function openLocal(spec: WinSpec, from?: Element | null) {
    open([spec], { from: from?.getBoundingClientRect() })
  }

  /* --- closing, zooming, shading ------------------------------------ */

  /** close the window in front, if there is one: the Close Window shortcut */
  function closeActive() {
    if (activeId) close(activeId)
  }

  /** take a window away, and nothing else: no animation, no focusing the next */
  function dismiss(id: string) {
    meta.delete(id)
    if (activeId === id) activeId = null
    setStore((s) => {
      s.wins = s.wins.filter((w) => w.id !== id)
      if (s.active === id) s.active = null
    })
    const boxes = { ...handle.state.boxes }
    delete boxes[id]
    api().setBoxes(boxes)
  }

  function close(id: string, to?: Element | null) {
    const win = find(id)
    if (!win) return
    const box = handle.state.boxes[id]
    const wasActive = activeId === id
    dismiss(id)
    const icon = to ?? iconFor(id)
    if (box && icon) zoomRects(icon.getBoundingClientRect(), box, "close")

    if (!wasActive) return
    const next = topmost(id)
    if (next) focus(next.id)
    else if (currentPath() !== "/") {
      following = "/"
      document.title = "EGOIST"
      router.navigate({ href: "/", replace: true })
    }
  }

  function toggleZoom(id: string) {
    const win = find(id)
    const box = handle.state.boxes[id]
    if (!win || !box || untrack(phone)) return
    const next = win.restore ?? { x: 8, y: 8, width: size.W - 24, height: size.H - DOCK_ROOM - 16 }
    patch(id, { restore: win.restore ? null : { ...box } })
    api().resize.resizeTo(id, next)
  }

  function toggleShade(id: string) {
    if (untrack(phone)) return
    const win = find(id)
    if (win) patch(id, { shaded: !win.shaded })
  }

  /* --- minimizing to the dock ---------------------------------------- */

  const MINIMIZE_MS = 520
  const GENIE_EASE = "cubic-bezier(0.4, 0, 0.6, 1)"
  const winEl = (id: string) => document.querySelector<HTMLElement>(`.win[data-win="${CSS.escape(id)}"]`)
  const animated = () => !untrack(phone) && !matchMedia("(prefers-reduced-motion: reduce)").matches

  /**
   * The macOS genie, roughly: the window's bottom edge pinches towards the
   * dock icon while the whole window slides down into it and shrinks.
   */
  function genie(w: DOMRect, t: DOMRect): Keyframe[] {
    const dx = t.left + t.width / 2 - (w.left + w.width / 2)
    const dy = t.top + t.height / 2 - w.bottom
    const s = Math.max(t.width / w.width, 0.03)
    // where along the bottom edge the window funnels into the icon, in %
    const at = clamp(((t.left + t.width / 2 - w.left) / w.width) * 100, 4, 96)
    const neck = (half: number) =>
      `polygon(0% 0%, 100% 0%, ${Math.min(100, at + half)}% 100%, ${Math.max(0, at - half)}% 100%)`
    const frame = (offset: number, move: number, sx: number, sy: number, half: number, opacity = 1) => ({
      offset,
      transformOrigin: "50% 100%",
      transform: `translate(${dx * move}px, ${dy * move}px) scale(${sx}, ${sy})`,
      clipPath: neck(half),
      opacity,
    })
    return [
      // the bottom edge pinches towards the icon first, the window barely moves
      frame(0, 0, 1, 1, 100),
      frame(0.25, 0.04, 1, 1, 34),
      // then it pours down the funnel, narrowing as it goes
      frame(0.5, 0.32, 0.66, 0.78, 16),
      frame(0.75, 0.74, Math.max(s * 3, 0.24), Math.max(s * 2.6, 0.3), 9, 0.95),
      frame(1, 1, s, s, 6, 0),
    ]
  }

  function minimize(id: string) {
    const win = find(id)
    // a phone has no dock to put windows in: closing goes home
    if (!win || win.minimized || untrack(phone)) return
    const el = winEl(id)
    // the new dock item appears just before the trash, so aim there
    const target = document.querySelector('.dock-item[data-icon="trash"]')?.getBoundingClientRect()
    const done = () => {
      patch(id, { minimized: true })
      if (activeId !== id) return
      const next = topmost(id)
      if (next) focus(next.id)
      else deactivate()
    }
    if (!el || !target || !animated()) return done()
    el.style.pointerEvents = "none"
    const anim = el.animate(genie(el.getBoundingClientRect(), target), {
      duration: MINIMIZE_MS,
      easing: GENIE_EASE,
      fill: "forwards",
    })
    anim.finished
      .then(() => {
        done()
        // let the window hide itself before dropping the last frame
        requestAnimationFrame(() => {
          anim.cancel()
          el.style.pointerEvents = ""
        })
      })
      .catch(() => {})
  }

  /** out of the dock: the genie in reverse, from the dock item to the window */
  function unminimize(id: string) {
    const from = document.querySelector(`[data-dock-win="${CSS.escape(id)}"]`)?.getBoundingClientRect()
    patch(id, { minimized: false })
    const el = winEl(id)
    if (!el || !from || !animated()) return
    // keyframes keep it visible until the store's change has rendered
    const frames = genie(el.getBoundingClientRect(), from)
      .reverse()
      .map((f, i, all) => ({ ...f, offset: i === 0 ? 0 : i === all.length - 1 ? 1 : 1 - (f.offset as number), visibility: "visible" }))
    el.animate(frames, { duration: MINIMIZE_MS - 60, easing: GENIE_EASE })
  }

  /** small windows take the height of their content */
  function measure(id: string, el: HTMLElement) {
    const box = handle.state.boxes[id]
    if (!box) return
    const room = size.H - DOCK_ROOM
    const height = Math.min(Math.max(MIN_WINDOW.height, Math.ceil(el.offsetHeight)), room - 16)
    // grown to its content, it moves up if it would reach under the dock
    // (unless you've put it there yourself)
    const y = savedBoxes[id] ? box.y : Math.max(12, Math.min(box.y, room - height - 8))
    api().setBoxes({ ...handle.state.boxes, [id]: fit({ ...box, y, height }, size.W, size.H) })
    patch(id, { measured: true })
  }

  function reset() {
    savedBoxes = {}
    savedIcons = {}
    write(WIN_STORE, {})
    write(ICON_STORE, {})
    // small windows size themselves to their content again, unzoomed
    const small = [...meta.values()].filter((w) => w.width)
    for (const win of small) patch(win.id, { measured: false, restore: null })
    layout()
    // once they've rendered at their natural height, measure them
    requestAnimationFrame(() =>
      requestAnimationFrame(() => {
        for (const win of small) {
          const el = winEl(win.id)
          if (el) measure(win.id, el)
        }
      }),
    )
  }

  /* --- zoom rects: the outline animation between an icon and a window */

  function zoomRects(a: DOMRect, b: Box, dir: "open" | "close") {
    if (!zoomLayer || !desktopEl || untrack(phone)) return
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return
    const base = desktopEl.getBoundingClientRect()
    const from = { x: a.left - base.left, y: a.top - base.top, width: a.width, height: a.height }
    const [start, end] = dir === "open" ? [from, b] : [b, from]
    const steps = 9
    for (let i = 1; i <= steps; i++) {
      const t = 1 - Math.pow(1 - i / steps, 2)
      const el = document.createElement("div")
      el.className = "zoom-rect"
      Object.assign(el.style, {
        left: `${start.x + (end.x - start.x) * t}px`,
        top: `${start.y + (end.y - start.y) * t}px`,
        width: `${start.width + (end.width - start.width) * t}px`,
        height: `${start.height + (end.height - start.height) * t}px`,
        animationDelay: `${i * 22}ms`,
      })
      zoomLayer.append(el)
      setTimeout(() => el.remove(), i * 22 + 120)
    }
  }

  const iconFor = (id: string): Element | null => {
    if (!desktopEl) return null
    const sel = (key: string) => `[data-icon="${CSS.escape(key)}"]`
    return (
      document.querySelector(sel(id)) ??
      (id.startsWith("post:") ? document.querySelector(sel("writing")) : null)
    )
  }

  /* --- the real screen ------------------------------------------------ */

  function layout() {
    if (!desktopEl) return
    size = { W: desktopEl.clientWidth, H: desktopEl.clientHeight }
    const boxes: Record<string, Box> = {}
    for (const win of meta.values()) {
      const box = boxFor(win, Object.values(boxes))
      // a small window that has measured its content keeps that height;
      // the default layout only has a placeholder for it
      const now = handle.state.boxes[win.id]
      boxes[win.id] =
        win.width && win.measured && now && !savedBoxes[win.id] ? { ...box, height: now.height } : box
    }
    api().setBoxes(boxes)
    api().setPositions({ ...iconPositions(size.W, size.H - DOCK_ROOM), ...savedIcons })
  }

  const mount = (el: HTMLElement) => (desktopEl = el)
  const mountZoomLayer = (el: HTMLElement) => (zoomLayer = el)

  onSettled(() => {
    const mq = matchMedia(PHONE_QUERY)
    setPhone(mq.matches)
    // the first render already used the real screen; this only corrects for
    // anything the estimate above missed (a scrollbar, say), before paint
    layout()
    setReady(true)
    isReady = true

    let raf = 0
    const onResize = () => {
      cancelAnimationFrame(raf)
      raf = requestAnimationFrame(() => {
        if (!desktopEl) return
        size = { W: desktopEl.clientWidth, H: desktopEl.clientHeight }
        const boxes: Record<string, Box> = {}
        for (const [id, box] of Object.entries(handle.state.boxes)) boxes[id] = fit(box, size.W, size.H)
        api().setBoxes(boxes)
        api().setPositions({ ...iconPositions(size.W, size.H - DOCK_ROOM), ...savedIcons })
      })
    }
    const onMq = () => {
      setPhone(mq.matches)
      // narrowed to a phone with several windows open: keep the front one
      if (mq.matches && activeId) for (const id of [...meta.keys()]) if (id !== activeId) dismiss(id)
    }
    addEventListener("resize", onResize)
    mq.addEventListener("change", onMq)
    return () => {
      removeEventListener("resize", onResize)
      mq.removeEventListener("change", onMq)
    }
  })

  // Windows open when the address moves to another page, and only then. The
  // router reports the same route again whenever it refreshes a loader in the
  // background; reacting to those reopened every window you'd closed.
  let landed = initial.length ? currentPath() : null
  createEffect(route, (next) => {
    if (!next || next.path === landed) return
    landed = next.path
    if (following === next.path) {
      following = null
      return
    }
    const { focus: f, from } = pending
    pending = {}
    open(next.specs, { focus: f, from })
  })

  return {
    store,
    handle: handle as PrimitiveHandle<typeof desktop>,
    ready,
    phone,
    open,
    openLocal,
    focus,
    close,
    closeActive,
    deactivate,
    toggleZoom,
    toggleShade,
    minimize,
    measure,
    reset,
    navigateTo,
    mount,
    mountZoomLayer,
  }
}
