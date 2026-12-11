import { For, onSettled } from "solid-js"
import { clear, dim, light } from "~/lib/ambient"
import type { GalleryItem } from "~/lib/content"
import { useI18n } from "~/lib/i18n"
import { Icon } from "./Icon"

/**
 * The gallery: a masonry wall whose columns drift at their own pace as you
 * scroll, and a lightbox that flies each image out of its tile. Both are
 * plain DOM code, set up once the page settles and torn down when it leaves.
 */
const EASE_OUT = "cubic-bezier(0.16, 1, 0.3, 1)"
const EASE_SPRING = "cubic-bezier(0.2, 0.9, 0.1, 1.02)"
const EASE_IN_OUT = "cubic-bezier(0.65, 0, 0.2, 1)"

type Frame = { left: number; top: number; width: number; height: number }

function setup(wall: HTMLElement, lb: HTMLElement, signal: AbortSignal) {
  const tiles = Array.from(wall.querySelectorAll<HTMLAnchorElement>("[data-tile]"))
  const root = document.documentElement
  const reduced = matchMedia("(prefers-reduced-motion: reduce)")
  const finePointer = matchMedia("(hover: hover) and (pointer: fine)")
  const on = (target: EventTarget, type: string, fn: (e: any) => void, opts: AddEventListenerOptions = {}) =>
    target.addEventListener(type, fn, { ...opts, signal })

  const radius = () => parseFloat(getComputedStyle(root).getPropertyValue("--gl-radius")) || 12
  // tiles wait, hidden, for their entrance and their image
  root.classList.add("gl-js")

  /* ---------------- images fade in once decoded ---------------- */

  for (const tile of tiles) {
    const img = tile.querySelector("img")!
    const done = () => tile.classList.add("is-loaded")
    if (img.complete && img.naturalWidth) done()
    else on(img, "load", done, { once: true })
  }

  /* ---------------- masonry + parallax columns ---------------- */

  // how fast each column drifts relative to the scroll, per column count
  const SPEEDS: Record<number, number[]> = {
    3: [0.15, 0.7, 0.35],
    4: [0, 0.6, 0.2, 0.85],
  }

  let columns: HTMLElement[] = []
  let colCount = 0
  let current: number[] = []
  let target: number[] = []
  let raf = 0
  let last = 0

  function layout() {
    const n = parseInt(getComputedStyle(wall).getPropertyValue("--cols"), 10) || 3
    if (n === colCount) return
    colCount = n
    const heights = new Array(n).fill(0)
    const cols = Array.from({ length: n }, () => {
      const col = document.createElement("div")
      col.className = "gl-col"
      return col
    })
    for (const tile of tiles) {
      const i = heights.indexOf(Math.min(...heights))
      cols[i]!.append(tile)
      heights[i] += Number(tile.dataset.h) / Number(tile.dataset.w) + 0.04
    }
    for (const col of columns) col.remove()
    wall.append(...cols)
    columns = cols
    current = cols.map(() => 0)
    wall.dataset.ready = ""
    snap()
  }

  function measure() {
    const speeds = SPEEDS[colCount]
    if (!speeds || reduced.matches) {
      target = columns.map(() => 0)
      return
    }
    // leading columns move up faster than the page, proportional to scroll,
    // so the wall sits flush at the top and fans out as you go down
    const amp = Math.min(innerHeight * 0.24, 220)
    const travel = scrollY / (innerHeight + wall.offsetHeight)
    target = columns.map((_, i) => -travel * amp * (speeds[i] ?? 0))
  }

  function apply() {
    columns.forEach((col, i) => {
      col.style.transform = `translate3d(0, ${current[i]!.toFixed(2)}px, 0)`
    })
  }

  function tick(now: number) {
    raf = 0
    const dt = last ? Math.min(now - last, 64) : 16.7
    last = now
    measure()
    // frame-rate independent easing toward the target gives the wall weight
    const alpha = 1 - Math.pow(1 - 0.14, dt / 16.7)
    let moving = false
    current = current.map((c, i) => {
      const d = target[i]! - c
      if (Math.abs(d) < 0.05) return target[i]!
      moving = true
      return c + d * alpha
    })
    apply()
    if (moving) raf = requestAnimationFrame(tick)
    else last = 0
  }

  const kick = () => {
    if (!raf) raf = requestAnimationFrame(tick)
  }

  function snap() {
    measure()
    current = [...target]
    apply()
  }

  layout()
  on(window, "scroll", kick, { passive: true })
  on(window, "resize", () => {
    layout()
    kick()
  })
  on(reduced, "change", snap)
  signal.addEventListener("abort", () => cancelAnimationFrame(raf))

  /* ---------------- staggered entrance ---------------- */

  let firstBatch = true
  const io = new IntersectionObserver(
    (entries) => {
      const visible = entries
        .filter((e) => e.isIntersecting)
        .sort(
          (a, b) =>
            a.boundingClientRect.top +
            a.boundingClientRect.left * 0.6 -
            (b.boundingClientRect.top + b.boundingClientRect.left * 0.6),
        )
      visible.forEach((entry, k) => {
        const el = entry.target as HTMLElement
        el.style.setProperty("--delay", `${(firstBatch ? 180 : 0) + Math.min(k, 12) * 75}ms`)
        el.classList.add("is-in")
        io.unobserve(el)
      })
      if (visible.length) firstBatch = false
    },
    { rootMargin: "0px 0px -6% 0px" },
  )
  for (const tile of tiles) io.observe(tile)
  signal.addEventListener("abort", () => io.disconnect())

  /* ---------------- lightbox ---------------- */

  // fixed positioning must escape the page's animated (transformed) wrapper
  document.body.append(lb)
  signal.addEventListener("abort", () => {
    lb.remove()
    root.classList.remove("gl-locked")
    clear()
  })

  const stage = lb.querySelector<HTMLElement>("[data-stage]")!
  const backdrop = lb.querySelector<HTMLElement>("[data-backdrop]")!
  const countEl = lb.querySelector<HTMLElement>("[data-count]")!
  const captionEl = lb.querySelector<HTMLElement>("[data-caption]")!
  const closeBtn = lb.querySelector<HTMLButtonElement>("[data-close]")!
  const prevBtn = lb.querySelector<HTMLButtonElement>("[data-prev]")!
  const nextBtn = lb.querySelector<HTMLButtonElement>("[data-next]")!

  let isOpen = false
  let closing = false
  let index = 0
  let img: HTMLImageElement | null = null
  let imgFrame: Frame | null = null
  let lastFocus: HTMLElement | null = null
  // only hand focus back to the tile for keyboard users; after a mouse or
  // touch open it would just leave a stray focus ring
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

  function place(el: HTMLElement, f: Frame) {
    el.style.left = `${f.left}px`
    el.style.top = `${f.top}px`
    el.style.width = `${f.width}px`
    el.style.height = `${f.height}px`
  }

  function makeImage(i: number) {
    const tile = tiles[i]!
    const el = document.createElement("img")
    el.className = "gl-lb-img"
    el.alt = tile.dataset.alt!
    el.draggable = false
    el.style.setProperty("--lqip", tile.style.getPropertyValue("--lqip"))
    const f = frameFor(i)
    place(el, f)

    const sizes = `${Math.ceil(f.width)}px`
    const srcset = tile.dataset.fullSrcset!
    const thumb = tile.querySelector("img")!
    if (thumb.complete && thumb.currentSrc) {
      // show the thumbnail already loaded right away, swap once the sharp one is decoded
      el.src = thumb.currentSrc
      const hi = new Image()
      hi.sizes = sizes
      hi.srcset = srcset
      hi.decode()
        .then(() => {
          el.sizes = sizes
          el.srcset = srcset
        })
        .catch(() => {})
    } else {
      el.sizes = sizes
      el.srcset = srcset
    }
    return { el, frame: f }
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
    light(tile.dataset.tint!)
  }

  function flip(from: DOMRect, to: Frame) {
    const s = from.width / to.width
    return {
      transform: `translate3d(${from.left - to.left}px, ${from.top - to.top}px, 0) scale(${s})`,
      borderRadius: `${radius() / s}px`,
    }
  }

  const onScreen = (r: DOMRect) => r.bottom > 0 && r.top < innerHeight && r.width > 0

  // the address keeps the open image (/gallery#07), replacing rather than
  // adding history entries: the router owns those
  const setHash = (hash: string) =>
    history.replaceState(history.state, "", location.pathname + location.search + hash)

  function open(i: number) {
    if (isOpen) return
    isOpen = true
    index = i
    lastFocus = document.activeElement as HTMLElement | null

    root.classList.add("gl-locked")
    lb.hidden = false
    updateChrome(i)

    const tile = tiles[i]!
    tile.classList.add("is-in")
    const { el, frame } = makeImage(i)
    img = el
    imgFrame = frame
    stage.replaceChildren(el)

    const from = tile.getBoundingClientRect()
    tile.classList.add("is-hidden")

    if (!reduced.matches && onScreen(from)) {
      el.animate([flip(from, frame), { transform: "none", borderRadius: "8px" }], {
        duration: 720,
        easing: EASE_SPRING,
      })
    } else {
      el.animate(
        [
          { opacity: 0, transform: "scale(0.97)" },
          { opacity: 1, transform: "none" },
        ],
        { duration: dur(360), easing: EASE_OUT },
      )
    }
    backdrop.animate([{ opacity: 0 }, { opacity: 1 }], { duration: dur(500), easing: "ease-out" })

    void lb.offsetWidth
    lb.classList.add("is-open")
    closeBtn.focus({ preventScroll: true })

    preload(i + 1)
    preload(i - 1)
    setHash(`#${tile.dataset.id}`)
  }

  function go(dir: 1 | -1) {
    if (!isOpen || closing || !img) return
    const old = img
    const oldTile = tiles[index]!
    index = (index + dir + tiles.length) % tiles.length
    const tile = tiles[index]!

    oldTile.classList.remove("is-hidden")
    tile.classList.add("is-hidden", "is-in")
    updateChrome(index)

    const fromT = old.style.transform || "none"
    old.getAnimations().forEach((a) => a.cancel())
    old
      .animate(
        [
          { opacity: 1, transform: fromT },
          { opacity: 0, transform: `translate3d(${-dir * 90}px, 0, 0) scale(0.94)` },
        ],
        { duration: dur(420), easing: EASE_OUT, fill: "forwards" },
      )
      .finished.then(() => old.remove())
      .catch(() => {})

    const { el, frame } = makeImage(index)
    img = el
    imgFrame = frame
    stage.append(el)
    el.animate(
      [
        { opacity: 0, transform: `translate3d(${dir * 120}px, 0, 0) scale(0.96)` },
        { opacity: 1, transform: "none" },
      ],
      { duration: dur(620), easing: EASE_OUT },
    )

    preload(index + dir)
    setHash(`#${tile.dataset.id}`)
  }

  function ensureInView(tile: HTMLElement) {
    const r = tile.getBoundingClientRect()
    if (r.top >= 0 && r.bottom <= innerHeight) return
    window.scrollTo({ top: scrollY + r.top - Math.max(0, (innerHeight - r.height) / 2), behavior: "instant" })
    snap()
  }

  function close() {
    if (!isOpen || closing || !img || !imgFrame) return
    closing = true
    const el = img
    const frame = imgFrame
    const tile = tiles[index]!
    setHash("")

    lb.classList.remove("is-open")
    // never scroll the page on close: fly back to wherever the tile is now,
    // or fade out when it's out of view
    const to = tile.getBoundingClientRect()
    const fromT = el.style.transform || "none"
    el.getAnimations().forEach((a) => a.cancel())

    const anim =
      !reduced.matches && onScreen(to)
        ? el.animate([{ transform: fromT, borderRadius: "8px" }, flip(to, frame)], {
            duration: 560,
            easing: EASE_IN_OUT,
            fill: "forwards",
          })
        : el.animate(
            [
              { opacity: 1, transform: fromT },
              { opacity: 0, transform: "scale(0.96)" },
            ],
            { duration: dur(260), easing: "ease-out", fill: "forwards" },
          )

    const bdFrom = getComputedStyle(backdrop).opacity
    backdrop.getAnimations().forEach((a) => a.cancel())
    backdrop.style.opacity = ""
    backdrop.animate([{ opacity: bdFrom }, { opacity: 0 }], {
      duration: dur(480),
      easing: "ease-out",
      fill: "forwards",
    })

    anim.finished
      .then(() => {
        tile.classList.remove("is-hidden")
        stage.replaceChildren()
        backdrop.getAnimations().forEach((a) => a.cancel())
        lb.hidden = true
        root.classList.remove("gl-locked")
        isOpen = false
        closing = false
        img = null
        imgFrame = null
        clear()
        if (openedByKeyboard) (lastFocus ?? tile).focus({ preventScroll: true })
        else (document.activeElement as HTMLElement | null)?.blur()
      })
      .catch(() => {})
  }

  tiles.forEach((tile, i) => {
    on(tile, "click", (e: MouseEvent) => {
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return
      e.preventDefault()
      // detail is 0 when the click came from Enter or Space, not a pointer
      openedByKeyboard = e.detail === 0
      open(i)
    })
    on(tile, "pointerenter", (e: PointerEvent) => {
      if (e.pointerType === "mouse" && finePointer.matches) light(tile.dataset.tint!)
    })
    on(tile, "pointerleave", () => dim(140, () => isOpen))
  })

  on(closeBtn, "click", close)
  on(prevBtn, "click", () => go(-1))
  on(nextBtn, "click", () => go(1))

  on(window, "keydown", (e: KeyboardEvent) => {
    if (!isOpen) return
    if (e.key === "Escape") {
      e.preventDefault()
      close()
    } else if (e.key === "ArrowRight") {
      e.preventDefault()
      go(1)
    } else if (e.key === "ArrowLeft") {
      e.preventDefault()
      go(-1)
    } else if (e.key === "Tab") {
      // keep focus inside the dialog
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

  /* ---------------- drag: sideways to browse, down to dismiss ---------------- */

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
      const k = Math.min(Math.abs(dy) / 1400, 0.18)
      img.style.transform = `translate3d(${dx * 0.4}px, ${dy}px, 0) scale(${1 - k})`
      backdrop.style.opacity = String(1 - Math.min(Math.abs(dy) / 420, 0.75))
      lb.classList.toggle("is-open", Math.abs(dy) < 40)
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
    if (axis === "y" && (Math.abs(dy) > 110 || Math.abs(dy / dt) > 0.6)) return close()

    // not far enough: settle back
    const el = img
    const fromT = el.style.transform
    el.style.transform = ""
    el.animate([{ transform: fromT }, { transform: "none" }], { duration: dur(500), easing: EASE_SPRING })
    const bd = backdrop.style.opacity
    if (bd) {
      backdrop.style.opacity = ""
      backdrop.animate([{ opacity: bd }, { opacity: 1 }], { duration: dur(400) })
    }
    lb.classList.add("is-open")
  }
  on(stage, "pointerup", endDrag)
  on(stage, "pointercancel", endDrag)

  // a plain click anywhere off the image dismisses
  on(stage, "click", (e: MouseEvent) => {
    if (dragged) {
      dragged = false
      return
    }
    if (e.target !== img) close()
  })

  /* ---------------- deep link: /gallery#07 ---------------- */

  const linked = tiles.findIndex((t) => `#${t.dataset.id}` === location.hash)
  if (linked > -1) {
    ensureInView(tiles[linked]!)
    const timer = setTimeout(() => open(linked), 450)
    signal.addEventListener("abort", () => clearTimeout(timer))
  }
}

export function Gallery(props: { items: GalleryItem[] }) {
  const i18n = useI18n()
  const t = () => i18n.t().gallery
  const count = () => String(props.items.length).padStart(2, "0")
  let wall!: HTMLElement
  let lb!: HTMLElement

  onSettled(() => {
    const ctrl = new AbortController()
    setup(wall, lb, ctrl.signal)
    return () => ctrl.abort()
  })

  return (
    <>
      <div class="space-y-2.5 text-[15px]">
        <p class="max-w-md leading-relaxed text-fg/90 text-pretty">{t().intro}</p>
        <p class="font-mono text-[12px] text-faint tabular-nums">
          {t().count(count())}
          <span class="gl-hint">{t().hint}</span>
        </p>
      </div>

      <div class="gl-wall" ref={(el) => (wall = el)}>
        <For each={props.items}>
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
              aria-label={t().open(i() + 1, props.items.length, item.alt)}
              style={{
                "--tint": item.tint,
                "--lqip": `url(${item.lqip})`,
                "aspect-ratio": `${item.width}/${item.height}`,
              }}
            >
              <img
                src={item.thumb.src}
                srcset={item.thumb.srcset}
                sizes="(min-width: 1024px) min(24vw, 340px), (min-width: 640px) 31vw, 47vw"
                alt={item.alt}
                width={item.width}
                height={item.height}
                loading={i() < 8 ? "eager" : "lazy"}
                decoding="async"
                draggable={false}
                class="gl-tile-img"
              />
              <span class="gl-tile-shade" aria-hidden="true" />
              <span class="gl-tile-caption" aria-hidden="true">
                <span class="gl-tile-id">{item.id}</span>
                {item.caption && <span class="gl-tile-alt">{item.caption}</span>}
              </span>
            </a>
          )}
        </For>
      </div>

      <div
        class="gl-lb"
        ref={(el) => (lb = el)}
        role="dialog"
        aria-modal="true"
        aria-label={t().viewer}
        hidden
      >
        <div class="gl-lb-backdrop" data-backdrop />
        <div class="gl-lb-stage" data-stage />
        <div class="gl-lb-chrome gl-lb-top">
          <span class="gl-lb-count" aria-live="polite">
            <span data-count>01</span>
            <span class="text-faint"> / {count()}</span>
          </span>
          <button type="button" class="gl-lb-btn" data-close aria-label={t().close}>
            <Icon name="x" class="size-[18px]" />
          </button>
        </div>
        <button type="button" class="gl-lb-chrome gl-lb-btn gl-lb-nav gl-lb-prev" data-prev aria-label={t().prev}>
          <Icon name="arrow-left" class="size-[18px]" />
        </button>
        <button type="button" class="gl-lb-chrome gl-lb-btn gl-lb-nav gl-lb-next" data-next aria-label={t().next}>
          <Icon name="arrow-right" class="size-[18px]" />
        </button>
        <p class="gl-lb-chrome gl-lb-caption" data-caption />
      </div>
    </>
  )
}
