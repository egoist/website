import { For, onSettled } from "solid-js"
import type { GalleryItem } from "~/server/content"
import { Body, Status, type ViewProps } from "../chrome"
import { useI18n } from "../i18n"

/**
 * The gallery: a masonry wall, and a lightbox that flies each image out of
 * its tile. The lightbox is plain DOM code set up once the window settles,
 * and torn down when the window closes.
 */
const EASE_OUT = "cubic-bezier(0.16, 1, 0.3, 1)"
const EASE_SPRING = "cubic-bezier(0.2, 0.9, 0.1, 1.02)"
const EASE_IN_OUT = "cubic-bezier(0.65, 0, 0.2, 1)"

type Frame = { left: number; top: number; width: number; height: number }

function setup(el: HTMLElement, signal: AbortSignal) {
  const tiles = Array.from(el.querySelectorAll<HTMLAnchorElement>("[data-tile]"))
  const root = document.documentElement
  const reduced = matchMedia("(prefers-reduced-motion: reduce)")
  const on = <K extends keyof WindowEventMap>(
    t: Window | Document | HTMLElement,
    type: K | string,
    fn: (e: any) => void,
    opts: AddEventListenerOptions = {},
  ) => t.addEventListener(type, fn, { ...opts, signal })

  for (const tile of tiles) {
    const img = tile.querySelector("img")!
    const done = () => tile.classList.add("is-loaded")
    if (img.complete && img.naturalWidth) done()
    else on(img, "load", done, { once: true })
  }

  const lb = el.querySelector<HTMLElement>("[data-lightbox]")!
  // fixed positioning has to escape the window
  document.body.append(lb)
  signal.addEventListener("abort", () => {
    lb.remove()
    root.classList.remove("gl-locked")
  })

  const stage = lb.querySelector<HTMLElement>("[data-stage]")!
  const backdrop = lb.querySelector<HTMLElement>("[data-backdrop]")!
  const countEl = lb.querySelector<HTMLElement>("[data-count]")!
  const captionEl = lb.querySelector<HTMLElement>("[data-caption]")!
  const closeBtn = lb.querySelector<HTMLButtonElement>("[data-lb-close]")!
  const prevBtn = lb.querySelector<HTMLButtonElement>("[data-prev]")!
  const nextBtn = lb.querySelector<HTMLButtonElement>("[data-next]")!

  let isOpen = false
  let closing = false
  let index = 0
  let img: HTMLImageElement | null = null
  let imgFrame: Frame | null = null
  let lastFocus: HTMLElement | null = null
  let openedByKeyboard = false

  const dur = (ms: number) => (reduced.matches ? 1 : ms)

  function frameFor(i: number): Frame {
    const w = Number(tiles[i]!.dataset.w)
    const h = Number(tiles[i]!.dataset.h)
    const small = innerWidth < 640
    const padX = small ? 12 : 96
    const padTop = 64
    const padBottom = small ? 96 : 84
    const s = Math.min((innerWidth - padX * 2) / w, (innerHeight - padTop - padBottom) / h, 1)
    const width = w * s
    const height = h * s
    return {
      left: (innerWidth - width) / 2,
      top: padTop + (innerHeight - padTop - padBottom - height) / 2,
      width,
      height,
    }
  }

  function place(img: HTMLElement, f: Frame) {
    img.style.left = `${f.left}px`
    img.style.top = `${f.top}px`
    img.style.width = `${f.width}px`
    img.style.height = `${f.height}px`
  }

  function makeImage(i: number) {
    const tile = tiles[i]!
    const im = document.createElement("img")
    im.className = "gl-lb-img"
    im.alt = tile.dataset.alt!
    im.draggable = false
    im.style.setProperty("--lqip", tile.style.getPropertyValue("--lqip"))
    const f = frameFor(i)
    place(im, f)
    const sizes = `${Math.ceil(f.width)}px`
    const srcset = tile.dataset.fullSrcset!
    const thumb = tile.querySelector("img")!
    if (thumb.complete && thumb.currentSrc) {
      im.src = thumb.currentSrc
      const hi = new Image()
      hi.sizes = sizes
      hi.srcset = srcset
      hi.decode()
        .then(() => {
          im.sizes = sizes
          im.srcset = srcset
        })
        .catch(() => {})
    } else {
      im.sizes = sizes
      im.srcset = srcset
    }
    return { im, frame: f }
  }

  function preload(i: number) {
    const n = (i + tiles.length) % tiles.length
    const hi = new Image()
    hi.sizes = `${Math.ceil(frameFor(n).width)}px`
    hi.srcset = tiles[n]!.dataset.fullSrcset!
  }

  function updateChrome(i: number) {
    const tile = tiles[i]!
    countEl.textContent = tile.dataset.id!
    captionEl.textContent = tile.dataset.caption ?? ""
    lb.style.setProperty("--lb-tint", tile.dataset.tint!)
  }

  const flip = (from: DOMRect, to: Frame) => ({
    transform: `translate3d(${from.left - to.left}px, ${from.top - to.top}px, 0) scale(${from.width / to.width})`,
  })
  const onScreen = (r: DOMRect) => r.bottom > 0 && r.top < innerHeight && r.width > 0

  function open(i: number, { fromHistory = false } = {}) {
    if (isOpen) return
    isOpen = true
    index = i
    lastFocus = document.activeElement as HTMLElement | null
    root.classList.add("gl-locked")
    lb.hidden = false
    updateChrome(i)

    const tile = tiles[i]!
    const { im, frame } = makeImage(i)
    img = im
    imgFrame = frame
    stage.replaceChildren(im)
    const from = tile.getBoundingClientRect()
    tile.classList.add("is-hidden")

    if (!reduced.matches && onScreen(from)) {
      im.animate([flip(from, frame), { transform: "none" }], { duration: 560, easing: EASE_SPRING })
    } else {
      im.animate([{ opacity: 0 }, { opacity: 1 }], { duration: dur(200) })
    }
    // a smooth fade: stepping a full-screen overlay through a few opacities
    // reads as a flicker. "backwards" holds it transparent until it starts.
    backdrop.getAnimations().forEach((a) => a.cancel())
    backdrop.style.opacity = ""
    backdrop.animate([{ opacity: 0 }, { opacity: 1 }], {
      duration: dur(220),
      easing: "ease-out",
      fill: "backwards",
    })
    void lb.offsetWidth
    lb.classList.add("is-open")
    closeBtn.focus({ preventScroll: true })
    preload(i + 1)
    preload(i - 1)

    // replaceState, not pushState: the router owns history entries
    if (!fromHistory) history.replaceState(history.state, "", `#${tile.dataset.id}`)
  }

  function go(dir: 1 | -1) {
    if (!isOpen || closing || !img) return
    const old = img
    tiles[index]!.classList.remove("is-hidden")
    index = (index + dir + tiles.length) % tiles.length
    const tile = tiles[index]!
    tile.classList.add("is-hidden")
    updateChrome(index)

    old.getAnimations().forEach((a) => a.cancel())
    old
      .animate(
        [{ opacity: 1 }, { opacity: 0, transform: `translate3d(${-dir * 80}px, 0, 0)` }],
        { duration: dur(300), easing: EASE_OUT, fill: "forwards" },
      )
      .finished.then(() => old.remove())

    const { im, frame } = makeImage(index)
    img = im
    imgFrame = frame
    stage.append(im)
    im.animate(
      [{ opacity: 0, transform: `translate3d(${dir * 100}px, 0, 0)` }, { opacity: 1, transform: "none" }],
      { duration: dur(420), easing: EASE_OUT },
    )
    preload(index + dir)
    history.replaceState(history.state, "", `#${tile.dataset.id}`)
  }

  function close() {
    if (!isOpen || closing || !img || !imgFrame) return
    closing = true
    const im = img
    const tile = tiles[index]!
    lb.classList.remove("is-open")
    const to = tile.getBoundingClientRect()
    const fromT = im.style.transform || "none"
    im.getAnimations().forEach((a) => a.cancel())
    const anim =
      !reduced.matches && onScreen(to)
        ? im.animate([{ transform: fromT }, flip(to, imgFrame)], {
            duration: 420,
            easing: EASE_IN_OUT,
            fill: "forwards",
          })
        : im.animate([{ opacity: 1 }, { opacity: 0 }], { duration: dur(200), fill: "forwards" })

    backdrop.style.opacity = ""
    backdrop.animate([{ opacity: 1 }, { opacity: 0 }], { duration: dur(360), fill: "forwards" })

    anim.finished.then(() => {
      tile.classList.remove("is-hidden")
      stage.replaceChildren()
      backdrop.getAnimations().forEach((a) => a.cancel())
      lb.hidden = true
      root.classList.remove("gl-locked")
      isOpen = false
      closing = false
      img = null
      imgFrame = null
      if (openedByKeyboard) (lastFocus ?? tile).focus({ preventScroll: true })
    })
  }

  function requestClose() {
    if (!isOpen || closing) return
    if (location.pathname === "/gallery")
      history.replaceState(history.state, "", location.pathname + location.search)
    close()
  }

  tiles.forEach((tile, i) => {
    on(tile, "click", (e: MouseEvent) => {
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return
      e.preventDefault()
      openedByKeyboard = e.detail === 0
      open(i)
    })
  })

  on(closeBtn, "click", requestClose)
  on(prevBtn, "click", () => go(-1))
  on(nextBtn, "click", () => go(1))

  on(window, "keydown", (e: KeyboardEvent) => {
    if (!isOpen) return
    if (e.key === "Escape") {
      e.preventDefault()
      requestClose()
    } else if (e.key === "ArrowRight") {
      e.preventDefault()
      go(1)
    } else if (e.key === "ArrowLeft") {
      e.preventDefault()
      go(-1)
    } else if (e.key === "Tab") {
      const focusable = [closeBtn, prevBtn, nextBtn].filter((b) => b.offsetParent !== null)
      const at = focusable.indexOf(document.activeElement as HTMLButtonElement)
      e.preventDefault()
      focusable[(at + (e.shiftKey ? -1 : 1) + focusable.length) % focusable.length]?.focus()
    }
  })

  on(window, "resize", () => {
    if (!isOpen || closing || !img) return
    imgFrame = frameFor(index)
    place(img, imgFrame)
  })

  /* drag sideways to browse, down to dismiss */
  let drag: { id: number; x: number; y: number; t: number; axis: "" | "x" | "y" } | null = null
  let dragged = false

  on(stage, "pointerdown", (e: PointerEvent) => {
    if (!isOpen || closing || e.button !== 0) return
    drag = { id: e.pointerId, x: e.clientX, y: e.clientY, t: e.timeStamp, axis: "" }
    dragged = false
  })

  on(stage, "pointermove", (e: PointerEvent) => {
    if (!drag || e.pointerId !== drag.id || !img) return
    const dx = e.clientX - drag.x
    const dy = e.clientY - drag.y
    if (!drag.axis) {
      if (Math.hypot(dx, dy) < 8) return
      drag.axis = Math.abs(dx) > Math.abs(dy) ? "x" : "y"
      dragged = true
      stage.setPointerCapture(e.pointerId)
      img.getAnimations().forEach((a) => a.finish())
    }
    if (drag.axis === "x") {
      img.style.transform = `translate3d(${dx}px, 0, 0) rotate(${dx * 0.008}deg)`
    } else {
      img.style.transform = `translate3d(${dx * 0.4}px, ${dy}px, 0)`
      backdrop.style.opacity = String(1 - Math.min(Math.abs(dy) / 420, 0.75))
    }
  })

  const endDrag = (e: PointerEvent) => {
    if (!drag || e.pointerId !== drag.id || !img) return
    const { axis } = drag
    const dx = e.clientX - drag.x
    const dy = e.clientY - drag.y
    const dt = Math.max(e.timeStamp - drag.t, 1)
    drag = null
    if (!axis) return
    if (axis === "x" && (Math.abs(dx) > 80 || Math.abs(dx / dt) > 0.5)) return go(dx < 0 ? 1 : -1)
    if (axis === "y" && (Math.abs(dy) > 110 || Math.abs(dy / dt) > 0.6)) return requestClose()
    const im = img
    const fromT = im.style.transform
    im.style.transform = ""
    im.animate([{ transform: fromT }, { transform: "none" }], { duration: dur(400), easing: EASE_SPRING })
    backdrop.style.opacity = ""
  }
  on(stage, "pointerup", endDrag)
  on(stage, "pointercancel", endDrag)

  on(stage, "click", (e: MouseEvent) => {
    if (dragged) {
      dragged = false
      return
    }
    if (e.target !== img) requestClose()
  })

  /* deep link: /gallery#07 */
  if (location.pathname === "/gallery") {
    const linked = tiles.findIndex((t) => `#${t.dataset.id}` === location.hash)
    if (linked > -1) {
      tiles[linked]!.scrollIntoView({ block: "center" })
      setTimeout(() => open(linked, { fromHistory: true }), 450)
    }
  }
}


export function Gallery(props: ViewProps<GalleryItem[]>) {
  const i18n = useI18n()
  const t = () => i18n.t().gallery
  const items = () => props.win.data ?? []
  const count = () => String(items().length).padStart(2, "0")
  let el: HTMLDivElement | undefined

  onSettled(() => {
    if (!el) return
    const ac = new AbortController()
    setup(el, ac.signal)
    return () => ac.abort()
  })

  return (
    <>
      <Body class="gl" ref={(node) => (el = node)}>
        <p class="gl-intro">
          {t().intro[0]}
          <span class="hl">{t().intro[1]}</span>
          {t().intro[2]}
        </p>
        <div class="gl-wall">
          <For each={items()}>
            {(item, i) => (
              <a
                href={item.full.src}
                class="gl-tile"
                data-tile
                data-id={item.id}
                data-w={item.width}
                data-h={item.height}
                data-alt={item.alt}
                data-caption={item.caption}
                data-tint={item.tint}
                data-full-srcset={item.full.srcset}
                aria-label={t().open(i() + 1, items().length, item.alt)}
                style={{
                  "--tint": item.tint,
                  "--lqip": `url(${item.lqip})`,
                  "aspect-ratio": `${item.width}/${item.height}`,
                }}
              >
                <img
                  src={item.thumb.src}
                  srcset={item.thumb.srcset}
                  sizes="(min-width: 1024px) 300px, 47vw"
                  alt={item.alt}
                  width={item.width}
                  height={item.height}
                  loading={i() < 8 ? "eager" : "lazy"}
                  decoding="async"
                  draggable={false}
                  class="gl-tile-img"
                />
                <span class="gl-tile-name" aria-hidden="true">
                  {item.id}.png
                </span>
              </a>
            )}
          </For>
        </div>

        <div class="gl-lb" data-lightbox role="dialog" aria-modal="true" aria-label={t().viewer} hidden>
          <div class="gl-lb-backdrop" data-backdrop />
          <div class="gl-lb-stage" data-stage />
          <div class="gl-lb-chrome gl-lb-top">
            <span class="gl-lb-count" aria-live="polite">
              <span data-count>01</span>
              <span> / {count()}</span>
            </span>
            <button type="button" class="gl-lb-btn" data-lb-close aria-label={t().close}>
              ✕
            </button>
          </div>
          <button type="button" class="gl-lb-chrome gl-lb-btn gl-lb-nav gl-lb-prev" data-prev aria-label={t().prev}>
            ←
          </button>
          <button type="button" class="gl-lb-chrome gl-lb-btn gl-lb-nav gl-lb-next" data-next aria-label={t().next}>
            →
          </button>
          <p class="gl-lb-chrome gl-lb-caption" data-caption />
        </div>
      </Body>
      <Status>
        <span>{t().items(count())}</span>
        <span class="gl-hint">{t().hint}</span>
      </Status>
    </>
  )
}
