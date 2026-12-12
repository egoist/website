import { Link, useLocation } from "@tanstack/solid-router"
import { For, onSettled } from "solid-js"
import { site } from "~/config"
import { LANG_PREFS, useI18n, type LangPref } from "~/lib/i18n"
import { stripLocale } from "~/lib/locale"
import { Icon } from "./Icon"

const nav = [
  { key: "about", href: "/about" },
  { key: "uses", href: "/uses" },
  { key: "gallery", href: "/gallery" },
  { key: "donate", href: "/donate" },
  { key: "rss", href: "/rss.xml" },
] as const

// plain paths: the router matches /about and /zh/about to the post routes on its own
type Path = "/"
const isFile = (href: string) => /\.[a-z]+$/.test(href)

/** Auto / English / 中文: a plain select, styled down to quiet text */
export function LangSelect(props: { class?: string }) {
  const i18n = useI18n()
  return (
    <label class={`lang-select ${props.class ?? ""}`}>
      <Icon name="globe" class="size-3.5 shrink-0" />
      <span class="sr-only">{i18n.t().lang.label}</span>
      <select value={i18n.pref()} onChange={(e) => i18n.setPref(e.currentTarget.value as LangPref)}>
        <For each={LANG_PREFS}>
          {(pref) => (
            <option value={pref} selected={i18n.pref() === pref}>
              {i18n.t().lang.names[pref]}
            </option>
          )}
        </For>
      </select>
    </label>
  )
}

export function Header() {
  const i18n = useI18n()
  const t = () => i18n.t()
  const location = useLocation()
  // the same page in either language counts
  const isActive = (href: string) => {
    const path = stripLocale(location().pathname)
    return path === href || path === `${href}/`
  }
  const href = (path: string) => (isFile(path) ? path : i18n.href(path))

  let header!: HTMLElement
  let toggle!: HTMLButtonElement
  let brand!: HTMLAnchorElement
  let overlay!: HTMLElement
  let inner!: HTMLElement
  let close: (opts?: { restoreFocus?: boolean; instant?: boolean }) => void = () => {}

  onSettled(() => {
    const ctrl = new AbortController()
    const { signal } = ctrl
    const root = document.documentElement
    const reduced = matchMedia("(prefers-reduced-motion: reduce)")
    const desktopMq = matchMedia("(min-width: 640px)")

    const EASE_OPEN = "cubic-bezier(0.16, 1, 0.3, 1)"
    const EASE_CLOSE = "cubic-bezier(0.32, 0.72, 0, 1)"

    let isOpen = false
    let clipAnim: Animation | null = null
    let seq = 0

    const bgRegions = () => Array.from(document.querySelectorAll<HTMLElement>("main, .site-footer"))

    function measureOrigin() {
      const btnRect = toggle.getBoundingClientRect()
      const hdrRect = header.getBoundingClientRect()
      const ox = btnRect.left + btnRect.width / 2
      const oy = btnRect.top + btnRect.height / 2
      const r = Math.hypot(Math.max(ox, innerWidth - ox), Math.max(oy, innerHeight - oy)) + 12
      overlay.style.setProperty("--ox", `${ox.toFixed(1)}px`)
      overlay.style.setProperty("--oy", `${oy.toFixed(1)}px`)
      overlay.style.setProperty("--mnav-top", `${Math.max(hdrRect.bottom, 56).toFixed(1)}px`)
      return { ox, oy, r }
    }

    function setInert(value: boolean) {
      for (const el of bgRegions()) el.inert = value
    }

    function finishClose() {
      overlay.hidden = true
      overlay.style.clipPath = ""
      header.classList.remove("is-elevated")
      root.classList.remove("mnav-locked")
      setInert(false)
    }

    function openMenu() {
      if (isOpen) return
      isOpen = true
      const token = ++seq
      const { ox, oy, r } = measureOrigin()
      const at = `at ${ox.toFixed(1)}px ${oy.toFixed(1)}px`
      const endClip = `circle(${r.toFixed(1)}px ${at})`

      // pick up mid-flight if a close was still running
      let fromClip = `circle(0px ${at})`
      if (clipAnim && clipAnim.playState === "running") {
        const computed = getComputedStyle(overlay).clipPath
        if (computed && computed.startsWith("circle(")) fromClip = computed
        clipAnim.cancel()
        clipAnim = null
      }

      root.classList.add("mnav-locked")
      setInert(true)
      header.classList.add("is-elevated", "is-open")
      toggle.setAttribute("aria-expanded", "true")
      toggle.setAttribute("aria-label", t().menu.close)
      overlay.hidden = false
      // commit the starting styles so the transitions run on the first open too
      void overlay.offsetHeight

      if (reduced.matches) {
        overlay.classList.add("is-open")
        return
      }

      clipAnim = overlay.animate([{ clipPath: fromClip }, { clipPath: endClip }], {
        duration: 580,
        easing: EASE_OPEN,
        fill: "both",
      })
      requestAnimationFrame(() => {
        if (token === seq) overlay.classList.add("is-open")
      })
      clipAnim.finished
        .then(() => {
          if (token !== seq) return
          // once fully open, drop the clip so rotating the phone never cuts the veil
          clipAnim?.cancel()
          clipAnim = null
          overlay.style.clipPath = ""
        })
        .catch(() => {})
    }

    function closeMenu(opts?: { restoreFocus?: boolean; instant?: boolean }) {
      if (!isOpen) return
      isOpen = false
      const token = ++seq

      header.classList.remove("is-open")
      toggle.setAttribute("aria-expanded", "false")
      toggle.setAttribute("aria-label", t().menu.open)
      overlay.classList.remove("is-open")
      if (opts?.restoreFocus) toggle.focus()

      if (opts?.instant || reduced.matches) {
        clipAnim?.cancel()
        clipAnim = null
        finishClose()
        return
      }

      const { ox, oy, r } = measureOrigin()
      const at = `at ${ox.toFixed(1)}px ${oy.toFixed(1)}px`
      const full = `circle(${r.toFixed(1)}px ${at})`
      let fromClip = full
      if (clipAnim && clipAnim.playState === "running") {
        const computed = getComputedStyle(overlay).clipPath
        if (computed && computed.startsWith("circle(")) fromClip = computed
        clipAnim.cancel()
        clipAnim = null
      }
      // a moment for the links to tuck away before the veil contracts
      const delay = fromClip === full ? 70 : 0
      clipAnim = overlay.animate([{ clipPath: fromClip }, { clipPath: `circle(0px ${at})` }], {
        duration: 420,
        delay,
        easing: EASE_CLOSE,
        fill: "both",
      })
      clipAnim.finished
        .then(() => {
          if (token !== seq) return
          clipAnim?.cancel()
          clipAnim = null
          finishClose()
        })
        .catch(() => {})
    }
    close = closeMenu

    toggle.addEventListener("click", () => (isOpen ? closeMenu() : openMenu()), { signal })

    // tapping empty space closes
    overlay.addEventListener(
      "click",
      (e) => {
        if (e.target === overlay || e.target === inner) closeMenu()
      },
      { signal },
    )

    // Escape closes; Tab stays among the visible controls
    document.addEventListener(
      "keydown",
      (e) => {
        if (!isOpen) return
        if (e.key === "Escape") {
          e.preventDefault()
          closeMenu({ restoreFocus: true })
          return
        }
        if (e.key !== "Tab") return
        const focusables = [brand, toggle, ...overlay.querySelectorAll<HTMLElement>("a[href], button, select")]
        const first = focusables[0]!
        const last = focusables.at(-1)!
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault()
          last.focus()
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault()
          first.focus()
        }
      },
      { signal },
    )

    desktopMq.addEventListener("change", (e) => e.matches && closeMenu({ instant: true }), { signal })
    addEventListener("pageshow", (e: PageTransitionEvent) => e.persisted && closeMenu({ instant: true }), { signal })

    return () => {
      ctrl.abort()
      clipAnim?.cancel()
      if (isOpen) finishClose()
    }
  })

  return (
    <>
      <header ref={(el) => (header = el)} class="mnav-header flex items-center justify-between gap-4 text-sm">
        <Link ref={(el) => (brand = el)} to={i18n.href("/") as Path} class="group flex shrink-0 items-center gap-2.5 font-medium" onClick={() => close()}>
          <img
            src="/media/avatar.webp"
            width="24"
            height="24"
            class="mnav-avatar size-6 rounded-full grayscale transition duration-500 ease-out group-hover:grayscale-0"
            alt="egoist"
          />
          <span>EGOIST</span>
        </Link>

        <nav class="hidden items-center gap-5 sm:flex" aria-label="Primary">
          <For each={nav}>
            {(item) => {
              const cls = () =>
                `transition-colors duration-200 ${isActive(item.href) ? "text-fg" : "text-muted hover:text-fg"}`
              return isFile(item.href) ? (
                <a href={item.href} class={cls()}>
                  {t().nav[item.key]}
                </a>
              ) : (
                <Link to={href(item.href) as Path} class={cls()}>
                  {t().nav[item.key]}
                </Link>
              )
            }}
          </For>
          <LangSelect />
        </nav>

        <button
          ref={(el) => (toggle = el)}
          type="button"
          class="mnav-trigger sm:hidden"
          aria-expanded="false"
          aria-controls="mobile-nav"
          aria-label={t().menu.open}
        >
          <span class="mnav-trigger-label" aria-hidden="true">
            <span class="mnav-trigger-word mnav-trigger-word--open">{t().menu.openWord}</span>
            <span class="mnav-trigger-word mnav-trigger-word--close">{t().menu.closeWord}</span>
          </span>
          <span class="mnav-trigger-icon" aria-hidden="true">
            <span class="mnav-bar mnav-bar--top" />
            <span class="mnav-bar mnav-bar--bot" />
          </span>
        </button>
      </header>

      <div
        ref={(el) => (overlay = el)}
        id="mobile-nav"
        class="mnav sm:hidden"
        role="dialog"
        aria-modal="true"
        aria-label={t().menu.label}
        hidden
      >
        <div ref={(el) => (inner = el)} class="mnav-inner">
          <nav class="mnav-list" aria-label={t().menu.label} style={{ "--n": String(nav.length - 1) }}>
            <span class="mnav-rule" style={{ "--i": "0" }} aria-hidden="true" />
            <For each={nav}>
              {(item, i) => {
                const active = () => isActive(item.href)
                const children = (
                  <>
                    <span class="flex min-w-0 items-baseline gap-4">
                      <span class="mnav-index" aria-hidden="true">
                        {String(i() + 1).padStart(2, "0")}
                      </span>
                      <span class="mnav-label-mask">
                        <span class="mnav-label">{t().nav[item.key]}</span>
                      </span>
                    </span>
                    <span class="mnav-meta" aria-hidden="true">
                      {active() ? (
                        <span class="mnav-dot" />
                      ) : (
                        <Icon
                          name={isFile(item.href) ? "arrow-up-right" : "arrow-right"}
                          class="mnav-arrow size-[18px]"
                        />
                      )}
                    </span>
                  </>
                )
                const onClick = (e: MouseEvent) => {
                  // the page you're on: just close instead of going nowhere
                  if (active()) e.preventDefault()
                  close()
                }
                return (
                  <div class="mnav-row" style={{ "--i": String(i()) }}>
                    {isFile(item.href) ? (
                      <a href={item.href} class="mnav-link">
                        {children}
                      </a>
                    ) : (
                      <Link
                        to={href(item.href) as Path}
                        class={`mnav-link ${active() ? "is-active" : ""}`}
                        aria-current={active() ? "page" : undefined}
                        onClick={onClick}
                      >
                        {children}
                      </Link>
                    )}
                    <span class="mnav-rule" style={{ "--i": String(i() + 1) }} aria-hidden="true" />
                  </div>
                )
              }}
            </For>
          </nav>

          <div class="mnav-footer">
            <div class="flex items-center gap-5 text-[13px] text-muted">
              <a href={`https://github.com/${site.github}`} class="py-1 transition-colors hover:text-fg">
                {t().footer.github}
              </a>
              <a href={`https://x.com/${site.twitter}`} class="py-1 transition-colors hover:text-fg">
                {t().footer.x}
              </a>
              <a href={`mailto:${site.email}`} class="py-1 transition-colors hover:text-fg">
                {t().footer.email}
              </a>
            </div>
            <LangSelect />
          </div>
        </div>
      </div>
    </>
  )
}
