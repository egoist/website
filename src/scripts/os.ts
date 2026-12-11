/**
 * EgoistOS window manager.
 *
 * Every page of the site renders its content as `.win` sections inside
 * `[data-windows]`. On the desktop we position those windows, let them be
 * dragged, resized, zoomed and window-shaded, and open other pages by fetching
 * them and adopting their windows, so nothing reloads. The address bar follows
 * whichever window is in front.
 *
 * On small screens (html.compact) windows stack like cards and the page
 * scrolls normally; most of the desktop behavior is switched off.
 */

type Geom = { x: number; y: number; w?: number; h?: number }
type Saved = Record<string, Geom>

const root = document.documentElement
const desktop = document.querySelector<HTMLElement>("[data-desktop]")!
const layer = document.querySelector<HTMLElement>("[data-windows]")!
const iconsEl = document.querySelector<HTMLElement>("[data-icons]")!
const zoomLayer = document.querySelector<HTMLElement>("[data-zoom-layer]")!

const reduced = matchMedia("(prefers-reduced-motion: reduce)")
const compactMq = matchMedia("(max-width: 767px)")
const isCompact = () => compactMq.matches

const WIN_STORE = "egoistos:windows:v1"
const ICON_STORE = "egoistos:icons:v1"
const BAR = 32 // title bar height, used to keep windows grabbable

/* ------------------------------------------------------------------ */
/* storage                                                             */
/* ------------------------------------------------------------------ */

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

let savedWins = read<Saved>(WIN_STORE, {})
let savedIcons = read<Saved>(ICON_STORE, {})

/* ------------------------------------------------------------------ */
/* helpers                                                             */
/* ------------------------------------------------------------------ */

const wins = () => Array.from(layer.querySelectorAll<HTMLElement>(":scope > .win"))
const byId = (id: string) =>
  layer.querySelector<HTMLElement>(`:scope > .win[data-win="${CSS.escape(id)}"]`)
const icons = () => Array.from(iconsEl.querySelectorAll<HTMLAnchorElement>(".icon"))
const size = () => ({ W: desktop.clientWidth, H: desktop.clientHeight })
const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v))
const normalize = (path: string) => (path.length > 1 ? path.replace(/\/+$/, "") : path)

/** room the icon column takes up on the right of wide desktops */
const iconGutter = (W: number) => (W >= 1100 ? 250 : 0)

let topZ = 10
let cascade = 0

/* ------------------------------------------------------------------ */
/* geometry                                                            */
/* ------------------------------------------------------------------ */

function welcomeGeom(W: number, H: number): Required<Geom> {
  const A = W - iconGutter(W)
  const w = clamp(A - 64, 320, 1010)
  return { x: 32, y: 26, w, h: clamp(H * 0.62, 320, 540) }
}

function defaults(win: HTMLElement): Geom {
  const { W, H } = size()
  const A = W - iconGutter(W)
  const id = win.dataset.win!
  const c = (cascade++ % 6) * 28

  if (id === "welcome") return welcomeGeom(W, H)
  if (id === "me") {
    const wl = welcomeGeom(W, H)
    const w = 250
    return { x: clamp(wl.x + wl.w - 130, 16, A - w - 16), y: 64, w }
  }
  if (id === "writing") {
    const w = clamp(A * 0.6, 360, 680)
    const h = clamp(H * 0.42, 240, 440)
    return { x: Math.max(16, A - w - 32), y: Math.max(16, H - h - 22), w, h }
  }
  if (id === "hello") {
    return { x: 56, y: Math.max(40, H - 260), w: 420 }
  }

  switch (win.dataset.kind) {
    case "gallery": {
      const w = Math.min(1240, W - 48)
      return { x: 24 + c, y: 18 + c, w, h: H - 44 }
    }
    case "small": {
      const w = Number(win.dataset.width) || 400
      return { x: Math.max(16, (A - w) / 2 + c), y: Math.max(32, H * 0.16) + c, w }
    }
    default: {
      const w = clamp(A - 64, 320, 880)
      return { x: Math.max(16, (A - w) / 2) + c, y: 18 + c, w, h: H - 44 }
    }
  }
}

/** keep at least part of the title bar on screen */
function fit(g: Geom): Geom {
  const { W, H } = size()
  const w = g.w ? Math.min(g.w, W - 8) : undefined
  const h = g.h ? Math.min(g.h, H - 8) : undefined
  const width = w ?? 300
  return {
    x: clamp(g.x, -(width - 96), W - 96),
    y: clamp(g.y, 0, H - BAR - 4),
    w,
    h,
  }
}

function apply(win: HTMLElement, g: Geom) {
  const f = fit(g)
  win.style.left = `${f.x}px`
  win.style.top = `${f.y}px`
  win.style.width = f.w ? `${f.w}px` : ""
  win.style.height = f.h ? `${f.h}px` : ""
}

function current(win: HTMLElement): Geom {
  return {
    x: win.offsetLeft,
    y: win.offsetTop,
    w: win.offsetWidth,
    h: win.style.height ? win.offsetHeight : undefined,
  }
}

function place(win: HTMLElement) {
  if (isCompact()) {
    win.style.cssText = ""
    return
  }
  const saved = savedWins[win.dataset.win!]
  apply(win, saved ?? defaults(win))
}

function remember(win: HTMLElement) {
  savedWins[win.dataset.win!] = current(win)
  write(WIN_STORE, savedWins)
}

/* ------------------------------------------------------------------ */
/* focus + url                                                         */
/* ------------------------------------------------------------------ */

const topmost = () =>
  wins().sort((a, b) => Number(b.style.zIndex || 0) - Number(a.style.zIndex || 0))[0] ??
  null

function syncUrl(win: HTMLElement, mode: "push" | "replace" = "replace") {
  const url = win.dataset.url
  if (!url) return
  const hash = normalize(location.pathname) === url ? location.hash : ""
  if (normalize(location.pathname) !== url) {
    history[mode === "push" ? "pushState" : "replaceState"]({ os: true }, "", url + hash)
  }
  if (win.dataset.doctitle) document.title = win.dataset.doctitle
  for (const a of document.querySelectorAll<HTMLAnchorElement>("[data-nav]")) {
    const target = a.dataset.focus ? byId(a.dataset.focus) === win : a.dataset.nav === url
    a.classList.toggle("is-current", target)
  }
}

function focus(win: HTMLElement | null, opts: { url?: "push" | "replace" | false } = {}) {
  for (const w of wins()) w.classList.toggle("is-active", w === win)
  if (!win) return
  if (!isCompact()) win.style.zIndex = String(++topZ)
  if (opts.url !== false) syncUrl(win, opts.url || "replace")
}

function deactivateAll() {
  for (const w of wins()) w.classList.remove("is-active")
}

/* ------------------------------------------------------------------ */
/* zoom rects: the outline animation between an icon and a window     */
/* ------------------------------------------------------------------ */

function zoomRects(from: DOMRect, to: DOMRect) {
  if (reduced.matches || isCompact()) return Promise.resolve()
  const base = desktop.getBoundingClientRect()
  const steps = 9
  const rects: HTMLElement[] = []
  for (let i = 1; i <= steps; i++) {
    const t = i / steps
    const ease = 1 - Math.pow(1 - t, 2)
    const el = document.createElement("div")
    el.className = "zoom-rect"
    el.style.left = `${from.left + (to.left - from.left) * ease - base.left}px`
    el.style.top = `${from.top + (to.top - from.top) * ease - base.top}px`
    el.style.width = `${from.width + (to.width - from.width) * ease}px`
    el.style.height = `${from.height + (to.height - from.height) * ease}px`
    el.style.animationDelay = `${i * 22}ms`
    zoomLayer.append(el)
    rects.push(el)
  }
  return new Promise<void>((resolve) =>
    setTimeout(() => {
      rects.forEach((r) => r.remove())
      resolve()
    }, steps * 22 + 90),
  )
}

const iconFor = (win: HTMLElement) => {
  const id = win.dataset.win!
  return (
    iconsEl.querySelector<HTMLElement>(`[data-icon="${CSS.escape(id)}"]`) ??
    (id.startsWith("post:") ? iconsEl.querySelector<HTMLElement>('[data-icon="writing"]') : null)
  )
}

const visibleRect = (el: Element | null | undefined) => {
  if (!el) return null
  const r = el.getBoundingClientRect()
  return r.width && r.bottom > 0 && r.top < innerHeight ? r : null
}

/* ------------------------------------------------------------------ */
/* mounting, opening, closing                                          */
/* ------------------------------------------------------------------ */

async function mount(win: HTMLElement, from?: Element | null) {
  win.querySelectorAll("script").forEach((s) => s.remove())
  if (isCompact()) {
    layer.prepend(win)
    place(win)
    win.scrollIntoView({ behavior: reduced.matches ? "auto" : "smooth", block: "start" })
    return
  }
  win.style.visibility = "hidden"
  layer.append(win)
  place(win)
  win.style.zIndex = String(++topZ)
  const fromRect = visibleRect(from) ?? visibleRect(iconFor(win))
  if (fromRect) await zoomRects(fromRect, win.getBoundingClientRect())
  win.style.visibility = ""
  if (!reduced.matches && !fromRect) {
    win.animate([{ opacity: 0, transform: "scale(0.97)" }, { opacity: 1, transform: "none" }], {
      duration: 160,
      easing: "steps(4, end)",
    })
  }
}

function close(win: HTMLElement) {
  const rect = win.getBoundingClientRect()
  const icon = visibleRect(iconFor(win))
  const wasActive = win.classList.contains("is-active")
  win.remove()
  if (icon && !isCompact()) zoomRects(rect, icon)
  if (wasActive) {
    const next = topmost()
    if (next) focus(next)
    else {
      deactivateAll()
      if (normalize(location.pathname) !== "/") history.replaceState({ os: true }, "", "/")
      document.title = "EGOIST"
    }
  }
}

function toggleZoom(win: HTMLElement) {
  if (isCompact()) return
  const { W, H } = size()
  if (win.dataset.restore) {
    apply(win, JSON.parse(win.dataset.restore))
    delete win.dataset.restore
  } else {
    win.dataset.restore = JSON.stringify(current(win))
    apply(win, { x: 8, y: 8, w: W - 22, h: H - 22 })
  }
  remember(win)
}

/** OS windows that ship as <template> in every page */
function openTemplate(id: string, from?: Element | null) {
  const existing = byId(id)
  if (existing) return focus(existing, { url: false })
  const tpl = document.querySelector<HTMLTemplateElement>(
    `template[data-template-for="${CSS.escape(id)}"]`,
  )
  const win = tpl?.content.firstElementChild?.cloneNode(true) as HTMLElement | undefined
  if (!win) return
  mount(win, from)
  focus(win, { url: false })
}

/* --- pages, fetched and adopted ----------------------------------- */

const pages = new Map<string, Promise<Document>>()
const fetchPage = (path: string) => {
  let page = pages.get(path)
  if (!page) {
    page = fetch(path, { headers: { accept: "text/html" } }).then(async (res) => {
      if (!res.ok || !res.headers.get("content-type")?.includes("text/html"))
        throw new Error(`${res.status}`)
      return new DOMParser().parseFromString(await res.text(), "text/html")
    })
    page.catch(() => pages.delete(path))
    pages.set(path, page)
  }
  return page
}

const seenStyles = new Set<string>()
const seenScripts = new Set<string>()
const scriptKey = (s: HTMLScriptElement) => s.getAttribute("src") || s.textContent || ""
const styleKey = (el: Element) =>
  el instanceof HTMLLinkElement ? el.getAttribute("href") || "" : el.textContent || ""

for (const el of document.querySelectorAll('style, link[rel="stylesheet"]'))
  seenStyles.add(styleKey(el))
for (const s of document.querySelectorAll("script")) seenScripts.add(scriptKey(s))

/** bring along the styles and scripts a fetched page needs */
function adoptAssets(doc: Document) {
  for (const el of doc.querySelectorAll('style, link[rel="stylesheet"]')) {
    const key = styleKey(el)
    if (!key || seenStyles.has(key)) continue
    seenStyles.add(key)
    document.head.append(document.importNode(el, true))
  }
  for (const old of doc.querySelectorAll<HTMLScriptElement>("script")) {
    const key = scriptKey(old)
    if (!key || seenScripts.has(key)) continue
    // skip ld+json and friends
    if (old.type && !["module", "text/javascript"].includes(old.type)) continue
    seenScripts.add(key)
    const s = document.createElement("script")
    for (const attr of old.attributes) s.setAttribute(attr.name, attr.value)
    s.textContent = old.textContent
    document.body.append(s)
  }
}

let busy = 0
const setBusy = (on: boolean) => {
  busy += on ? 1 : -1
  root.classList.toggle("is-busy", busy > 0)
}

async function openUrl(
  href: string,
  opts: { from?: Element | null; focusId?: string; history?: "push" | "replace" | false } = {},
) {
  const url = new URL(href, location.href)
  const path = normalize(url.pathname)
  const mode = opts.history ?? "push"

  const go = (target: HTMLElement | null) => {
    if (!target) return
    if (mode === "push" && normalize(location.pathname) !== path) {
      history.pushState({ os: true }, "", path + url.hash)
    }
    target.classList.remove("is-shaded")
    focus(target)
    if (isCompact()) target.scrollIntoView({ block: "start" })
    target.focus({ preventScroll: true })
  }

  // already open: bring it (and its siblings from the same page) forward
  const open = wins().filter((w) => w.dataset.url === path)
  const wanted = opts.focusId ? byId(opts.focusId) : open.at(-1)
  if (wanted && (!opts.focusId || wanted.dataset.url === path)) {
    if (!opts.focusId) open.forEach((w) => focus(w, { url: false }))
    go(wanted)
    return
  }

  setBusy(true)
  try {
    const doc = await fetchPage(path)
    adoptAssets(doc)
    let last: HTMLElement | null = null
    const mounting: Promise<void>[] = []
    for (const incoming of doc.querySelectorAll<HTMLElement>("[data-windows] > .win")) {
      let win = byId(incoming.dataset.win!)
      if (!win) {
        win = document.adoptNode(incoming)
        win.dataset.doctitle = doc.title
        mounting.push(mount(win, opts.from))
      } else {
        focus(win, { url: false })
      }
      last = win
    }
    await Promise.all(mounting)
    go(opts.focusId ? byId(opts.focusId) : last)
  } catch {
    location.href = url.href
  } finally {
    setBusy(false)
  }
}

/* ------------------------------------------------------------------ */
/* window interactions                                                 */
/* ------------------------------------------------------------------ */

layer.addEventListener("pointerdown", (e) => {
  const target = e.target as HTMLElement
  const win = target.closest<HTMLElement>(".win")
  if (!win) return
  if (!win.classList.contains("is-active") || Number(win.style.zIndex) < topZ) focus(win)
  if (isCompact() || e.button !== 0) return

  const grow = target.closest("[data-resize]")
  const bar = target.closest("[data-drag]")
  if (grow) startDrag(win, e, "resize")
  else if (bar && !target.closest("button, a")) startDrag(win, e, "move")
})

function startDrag(win: HTMLElement, e: PointerEvent, mode: "move" | "resize") {
  e.preventDefault()
  const handle = e.target as HTMLElement
  const start = current(win)
  const sx = e.clientX
  const sy = e.clientY
  let moved = false
  handle.setPointerCapture(e.pointerId)
  root.classList.add(mode === "move" ? "is-dragging" : "is-resizing")

  const onMove = (ev: PointerEvent) => {
    const dx = ev.clientX - sx
    const dy = ev.clientY - sy
    if (!moved && Math.hypot(dx, dy) < 3) return
    moved = true
    delete win.dataset.restore
    if (mode === "move") {
      apply(win, { ...start, h: win.style.height ? start.h : undefined, x: start.x + dx, y: start.y + dy })
    } else {
      const h = (start.h ?? win.offsetHeight) + dy
      apply(win, { x: start.x, y: start.y, w: Math.max(260, start.w! + dx), h: Math.max(140, h) })
    }
  }
  const onUp = () => {
    handle.removeEventListener("pointermove", onMove)
    handle.removeEventListener("pointerup", onUp)
    handle.removeEventListener("pointercancel", onUp)
    root.classList.remove("is-dragging", "is-resizing")
    if (moved) remember(win)
  }
  handle.addEventListener("pointermove", onMove)
  handle.addEventListener("pointerup", onUp)
  handle.addEventListener("pointercancel", onUp)
}

layer.addEventListener("click", (e) => {
  const target = e.target as HTMLElement
  const win = target.closest<HTMLElement>(".win")
  if (!win) return
  if (target.closest("[data-close]")) close(win)
  else if (target.closest("[data-zoom]")) toggleZoom(win)
})

// window-shade: double-click the title bar to roll the window up
layer.addEventListener("dblclick", (e) => {
  const target = e.target as HTMLElement
  if (!target.closest("[data-drag]") || target.closest("button")) return
  target.closest(".win")?.classList.toggle("is-shaded")
})

// keyboard focus moves the window forward too
layer.addEventListener("focusin", (e) => {
  const win = (e.target as HTMLElement).closest<HTMLElement>(".win")
  if (win && !win.classList.contains("is-active")) focus(win)
})

/* ------------------------------------------------------------------ */
/* selectable things: desktop icons and list rows                      */
/*   mouse: click selects, double-click opens                          */
/*   touch / keyboard: one tap or Enter opens                          */
/* ------------------------------------------------------------------ */

let pointerType = "mouse"
addEventListener("pointerdown", (e) => (pointerType = e.pointerType), true)

const wantsOpen = (e: MouseEvent) => e.detail === 0 || e.detail >= 2 || pointerType !== "mouse"

function selectIcons(list: Element[]) {
  for (const icon of icons()) icon.classList.toggle("is-selected", list.includes(icon))
}

function activateIcon(icon: HTMLAnchorElement) {
  if (icon.dataset.template) openTemplate(icon.dataset.template, icon)
  else openUrl(icon.href, { from: icon, focusId: icon.dataset.focus })
}

let iconDragged = false

iconsEl.addEventListener("click", (e) => {
  const icon = (e.target as HTMLElement).closest<HTMLAnchorElement>(".icon")
  if (!icon || e.metaKey || e.ctrlKey || e.shiftKey) return
  e.preventDefault()
  if (iconDragged) {
    iconDragged = false
    return
  }
  selectIcons([icon])
  deactivateAll()
  if (wantsOpen(e)) activateIcon(icon)
})

document.addEventListener("click", (e) => {
  const row = (e.target as HTMLElement).closest<HTMLAnchorElement>("[data-row]")
  if (!row || e.metaKey || e.ctrlKey || e.shiftKey) return
  e.preventDefault()
  const list = row.closest("[data-rows]")
  list?.querySelectorAll("[data-row]").forEach((r) => r.classList.toggle("is-selected", r === row))
  const hint = row.closest(".win")?.querySelector<HTMLElement>("[data-hint]")
  if (hint) hint.textContent = pointerType === "mouse" ? `“${row.dataset.title}”: double-click to read` : "Opening…"
  if (wantsOpen(e)) openUrl(row.href, { from: row })
})

/* --- icon layout + dragging --------------------------------------- */

const CELL_W = 104
const CELL_H = 96

function iconDefaults() {
  const { W, H } = size()
  const list = icons().filter((i) => !i.classList.contains("icon--trash"))
  const rows = Math.max(1, Math.floor((H - 130) / CELL_H))
  const cols = Math.ceil(list.length / rows)
  const perRow = Math.max(2, cols)
  const x0 = W - 20 - perRow * CELL_W
  const out = new Map<HTMLElement, Geom>()
  list.forEach((icon, i) => {
    out.set(icon, {
      x: x0 + (i % perRow) * CELL_W,
      y: 16 + Math.floor(i / perRow) * CELL_H,
    })
  })
  const trash = iconsEl.querySelector<HTMLElement>(".icon--trash")
  if (trash) out.set(trash, { x: W - 20 - CELL_W, y: H - CELL_H - 12 })
  return out
}

function layoutIcons() {
  if (isCompact()) {
    icons().forEach((i) => (i.style.cssText = ""))
    return
  }
  const { W, H } = size()
  for (const [icon, g] of iconDefaults()) {
    const saved = savedIcons[icon.dataset.icon!]
    const pos = saved ?? g
    icon.style.left = `${clamp(pos.x, 0, W - CELL_W)}px`
    icon.style.top = `${clamp(pos.y, 0, H - CELL_H)}px`
  }
}

iconsEl.addEventListener("pointerdown", (e) => {
  const icon = (e.target as HTMLElement).closest<HTMLAnchorElement>(".icon")
  if (!icon || isCompact() || e.button !== 0 || e.pointerType !== "mouse") return
  e.preventDefault() // no native link drag
  const sx = e.clientX
  const sy = e.clientY
  const ox = icon.offsetLeft
  const oy = icon.offsetTop
  let moved = false
  icon.setPointerCapture(e.pointerId)
  const onMove = (ev: PointerEvent) => {
    const dx = ev.clientX - sx
    const dy = ev.clientY - sy
    if (!moved && Math.hypot(dx, dy) < 4) return
    moved = true
    icon.classList.add("is-dragging")
    const { W, H } = size()
    icon.style.left = `${clamp(ox + dx, 0, W - CELL_W)}px`
    icon.style.top = `${clamp(oy + dy, 0, H - CELL_H)}px`
  }
  const onUp = () => {
    icon.removeEventListener("pointermove", onMove)
    icon.removeEventListener("pointerup", onUp)
    icon.classList.remove("is-dragging")
    if (moved) {
      iconDragged = true
      savedIcons[icon.dataset.icon!] = { x: icon.offsetLeft, y: icon.offsetTop }
      write(ICON_STORE, savedIcons)
      selectIcons([icon])
    }
  }
  icon.addEventListener("pointermove", onMove)
  icon.addEventListener("pointerup", onUp)
})

/* --- rubber-band selection on the empty desktop ------------------- */

desktop.addEventListener("pointerdown", (e) => {
  if (e.target !== desktop && e.target !== layer && e.target !== iconsEl) return
  selectIcons([])
  deactivateAll()
  closeMenu()
  if (isCompact() || e.button !== 0) return
  const base = desktop.getBoundingClientRect()
  const sx = e.clientX - base.left
  const sy = e.clientY - base.top
  const band = document.createElement("div")
  band.className = "band"
  zoomLayer.append(band)
  desktop.setPointerCapture(e.pointerId)
  const onMove = (ev: PointerEvent) => {
    const x = ev.clientX - base.left
    const y = ev.clientY - base.top
    const r = { l: Math.min(sx, x), t: Math.min(sy, y), r: Math.max(sx, x), b: Math.max(sy, y) }
    Object.assign(band.style, {
      left: `${r.l}px`,
      top: `${r.t}px`,
      width: `${r.r - r.l}px`,
      height: `${r.b - r.t}px`,
    })
    selectIcons(
      icons().filter((i) => {
        const ir = i.getBoundingClientRect()
        const il = ir.left - base.left
        const it = ir.top - base.top
        return il < r.r && il + ir.width > r.l && it < r.b && it + ir.height > r.t
      }),
    )
  }
  const onUp = () => {
    band.remove()
    desktop.removeEventListener("pointermove", onMove)
    desktop.removeEventListener("pointerup", onUp)
  }
  desktop.addEventListener("pointermove", onMove)
  desktop.addEventListener("pointerup", onUp)
})

/* ------------------------------------------------------------------ */
/* links anywhere open as windows                                      */
/* ------------------------------------------------------------------ */

document.addEventListener("click", (e) => {
  if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey)
    return
  const a = (e.target as HTMLElement).closest<HTMLAnchorElement>("a[href]")
  if (!a || (a.target && a.target !== "_self") || a.hasAttribute("download")) return
  const url = new URL(a.href)
  if (url.origin !== location.origin) return
  if (/\.[a-z0-9]+$/i.test(url.pathname)) return // files: rss.xml, images
  if (normalize(url.pathname) === normalize(location.pathname) && url.hash) return // in-page anchor
  e.preventDefault()
  closeMenu()
  openUrl(url.href, { from: a, focusId: a.dataset.focus })
})

addEventListener("popstate", () => {
  const path = normalize(location.pathname)
  const active = layer.querySelector<HTMLElement>(".win.is-active")
  if (active?.dataset.url === path) return // e.g. the gallery lightbox hash
  openUrl(location.href, { history: false })
})

/* ------------------------------------------------------------------ */
/* menu bar                                                            */
/* ------------------------------------------------------------------ */

const menuToggle = document.querySelector<HTMLButtonElement>("[data-menu-toggle]")!
const menuPop = document.querySelector<HTMLElement>("[data-menu-pop]")!

function openMenu() {
  menuPop.hidden = false
  menuToggle.setAttribute("aria-expanded", "true")
  menuPop.querySelector<HTMLElement>("[role=menuitem]")?.focus()
}
function closeMenu() {
  if (menuPop.hidden) return
  menuPop.hidden = true
  menuToggle.setAttribute("aria-expanded", "false")
}

menuToggle.addEventListener("click", () => (menuPop.hidden ? openMenu() : closeMenu()))
document.addEventListener("pointerdown", (e) => {
  if (!(e.target as HTMLElement).closest("[data-menu]")) closeMenu()
})
menuPop.addEventListener("keydown", (e) => {
  const items = Array.from(menuPop.querySelectorAll<HTMLElement>("[role=menuitem]")).filter(
    (i) => i.offsetParent !== null,
  )
  const at = items.indexOf(document.activeElement as HTMLElement)
  if (e.key === "ArrowDown" || e.key === "ArrowUp") {
    e.preventDefault()
    const next = (at + (e.key === "ArrowDown" ? 1 : -1) + items.length) % items.length
    items[next]?.focus()
  } else if (e.key === "Escape") {
    closeMenu()
    menuToggle.focus()
  }
})

menuPop.addEventListener("click", (e) => {
  const action = (e.target as HTMLElement).closest<HTMLElement>("[data-action]")?.dataset.action
  if (!action) return
  closeMenu()
  if (action === "about") openTemplate("about-os", menuToggle)
  else if (action === "empty") openTemplate("empty-bugs", iconsEl.querySelector(".icon--trash"))
  else if (action === "reset") resetDesktop()
  else if (action === "restart") {
    try {
      sessionStorage.removeItem("egoistos:booted")
    } catch {}
    root.classList.add("is-restarting")
    setTimeout(() => location.reload(), reduced.matches ? 0 : 450)
  }
})

function resetDesktop() {
  savedWins = {}
  savedIcons = {}
  write(WIN_STORE, savedWins)
  write(ICON_STORE, savedIcons)
  cascade = 0
  wins().forEach((w) => {
    delete w.dataset.restore
    w.classList.remove("is-shaded")
    place(w)
  })
  layoutIcons()
}

/* --- clock -------------------------------------------------------- */

const clock = document.querySelector<HTMLElement>("[data-clock]")
const fmt = new Intl.DateTimeFormat("en-US", {
  timeZone: "Asia/Shanghai",
  weekday: "short",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
})
const tick = () => {
  if (clock) clock.textContent = fmt.format(new Date()).replace(",", "")
}
tick()
setInterval(tick, 15_000)

/* ------------------------------------------------------------------ */
/* the hello alert: "Not now" doesn't give up that easily              */
/* ------------------------------------------------------------------ */

document.addEventListener("click", (e) => {
  const btn = (e.target as HTMLElement).closest<HTMLElement>("[data-not-now]")
  if (!btn) return
  const win = btn.closest<HTMLElement>(".win")!
  const tries = Number(btn.dataset.tries || 0) + 1
  btn.dataset.tries = String(tries)
  const lines = ["Are you sure?", "Really sure?", "Fine. 🥲"]
  btn.textContent = lines[Math.min(tries - 1, lines.length - 1)]!
  if (tries >= 3) {
    setTimeout(() => close(win), 500)
    return
  }
  if (!reduced.matches)
    win.animate(
      [0, -10, 10, -8, 8, -4, 0].map((x) => ({ translate: `${x}px 0` })),
      { duration: 380, easing: "steps(7, end)" },
    )
})

/* ------------------------------------------------------------------ */
/* boot                                                                */
/* ------------------------------------------------------------------ */

function layoutAll() {
  root.classList.toggle("compact", isCompact())
  wins().forEach(place)
  layoutIcons()
}

function init() {
  for (const w of wins()) w.dataset.doctitle = document.title
  layoutAll()
  const list = wins()
  list.forEach((w) => (w.style.zIndex = String(++topZ)))
  const front = list.at(-1) ?? null
  focus(front, { url: false })
  if (front) syncUrl(front)

  // deep links like /gallery#07 are handled by the page itself
  root.classList.add("os-ready")

  if (root.classList.contains("booting")) {
    const boot = document.querySelector<HTMLElement>("[data-boot]")!
    const finish = () => {
      if (!root.classList.contains("booting")) return
      try {
        sessionStorage.setItem("egoistos:booted", "1")
      } catch {}
      root.classList.remove("booting")
      if (!isCompact())
        list.forEach((w, i) =>
          w.animate([{ opacity: 0, transform: "scale(0.96)" }, { opacity: 1, transform: "none" }], {
            duration: 200,
            delay: 120 + i * 110,
            easing: "steps(5, end)",
            fill: "backwards",
          }),
        )
    }
    boot.addEventListener("click", finish)
    setTimeout(finish, 1700)
  }
}

let resizeRaf = 0
addEventListener("resize", () => {
  cancelAnimationFrame(resizeRaf)
  resizeRaf = requestAnimationFrame(() => {
    if (isCompact()) return layoutAll()
    for (const w of wins()) {
      if (savedWins[w.dataset.win!] || w.style.left) apply(w, current(w))
    }
    layoutIcons()
  })
})
compactMq.addEventListener("change", layoutAll)

init()
