import { confirm } from "@ui-sdk/solid/alert-dialog"
import {
  Menu,
  MenuContent,
  MenuItem,
  MenuItemIndicator,
  MenuRadioGroup,
  MenuRadioItem,
  MenuSeparator,
  MenuTrigger,
} from "@ui-sdk/solid/menu"
import { Menubar } from "@ui-sdk/solid/menubar"
import { For, createSignal, onSettled } from "solid-js"
import { getStats } from "~/server/content"
import { Glyph } from "./Glyph"
import { useI18n, type LangPref } from "./i18n"
import { NowLine } from "./NowLine"
import { CLOSE_SHORTCUT, HELP_SHORTCUT, useWM } from "./wm"
import { clockSpec } from "./windows/clock"
import { shortcutsSpec } from "./windows/system"

const nav = [
  { href: "/about" },
  { href: "/", focus: "writing" },
  { href: "/uses" },
  { href: "/gallery" },
  { href: "/donate" },
  { href: "/rss.xml" },
]

const prefs: LangPref[] = ["auto", "en", "zh"]

export function MenuBar() {
  const wm = useWM()
  const i18n = useI18n()
  const t = () => i18n.t()

  async function system(value: string) {
    if (value === "close") {
      wm.closeActive()
    } else if (value === "shortcuts") {
      wm.openLocal(shortcutsSpec)
    } else if (value === "about") {
      const stats = await getStats()
      wm.openLocal({ id: "about-os", kind: "about-os", title: "About EgoistOS", width: 460, data: stats })
    } else if (value === "reset") {
      wm.reset()
    } else if (value === "empty") {
      if (await confirm(t().confirmEmpty))
        wm.openLocal(
          { id: "empty-bugs", kind: "empty-bugs", title: "Alert", width: 400 },
          document.querySelector('[data-icon="trash"]'),
        )
    } else if (value === "restart") {
      if (await confirm(t().confirmRestart)) location.reload()
    }
  }

  function go(href: string) {
    const item = nav.find((n) => n.href === href)
    if (href.endsWith(".xml")) location.href = href
    else wm.navigateTo(href, { focus: item?.focus })
  }

  const current = (item: (typeof nav)[number]) => {
    const active = wm.store.wins.find((w) => w.id === wm.store.active)
    if (!active) return false
    return item.focus ? active.id === item.focus : active.url === item.href
  }

  return (
    <header class="menubar">
      <Menubar class="menubar-menus" aria-label="EgoistOS">
        {/* a returned promise would hold the menu open until it settles */}
        <Menu onAction={(value) => void system(value)}>
          <MenuTrigger class="menu-trigger menu-logo">
            <Glyph name="star" class="menu-star" />
            <span>EgoistOS</span>
          </MenuTrigger>
          <MenuContent class="menu-pop">
            <MenuItem value="close" shortcut={CLOSE_SHORTCUT} disabled={!wm.store.active}>
              {t().menu.closeWindow}
            </MenuItem>
            <MenuItem value="shortcuts" shortcut={HELP_SHORTCUT}>
              {t().menu.shortcuts}
            </MenuItem>
            <MenuSeparator class="menu-sep" />
            <MenuItem value="about">{t().menu.about}</MenuItem>
            <MenuSeparator class="menu-sep" />
            <MenuItem value="reset">{t().menu.reset}</MenuItem>
            <MenuItem value="empty">{t().menu.empty}</MenuItem>
            <MenuSeparator class="menu-sep" />
            <MenuItem value="restart">{t().menu.restart}</MenuItem>
          </MenuContent>
        </Menu>
        <Menu onAction={go}>
          <MenuTrigger class="menu-trigger menu-go">{t().menu.go}</MenuTrigger>
          <MenuContent class="menu-pop">
            <For each={nav}>{(item) => <MenuItem value={item.href}>{t().nav[item.href]}</MenuItem>}</For>
          </MenuContent>
        </Menu>
      </Menubar>

      <nav class="menubar-nav" aria-label="Primary">
        <For each={nav}>
          {(item) => (
            <a href={item.href} data-focus={item.focus} class={{ "is-current": current(item) }}>
              {t().nav[item.href]}
            </a>
          )}
        </For>
      </nav>

      <div class="menubar-right">
        <NowLine />
        {/* like an input menu: shows the language in use, lists the choices */}
        <Menu>
          <MenuTrigger class="menu-trigger menu-lang" aria-label={t().langMenu}>
            {t().langShort[i18n.locale()]}
          </MenuTrigger>
          <MenuContent class="menu-pop menu-pop--right">
            <MenuRadioGroup value={i18n.pref()} onValueChange={(value) => i18n.setPref(value as LangPref)}>
              <For each={prefs}>
                {(pref) => (
                  <MenuRadioItem value={pref} class="menu-radio" closeOnSelect>
                    <MenuItemIndicator keepMounted class="menu-check" />
                    {t().langNames[pref]}
                  </MenuRadioItem>
                )}
              </For>
            </MenuRadioGroup>
          </MenuContent>
        </Menu>
        <Clock />
      </div>
    </header>
  )
}

/** the time in the menu bar; it opens the Clock app */
function Clock() {
  const i18n = useI18n()
  const wm = useWM()
  const [now, setNow] = createSignal<Date | null>(null, { ownedWrite: true })
  onSettled(() => {
    // turn over exactly on the minute, in step with the Clock app
    let id: ReturnType<typeof setTimeout>
    const tick = () => {
      setNow(new Date())
      id = setTimeout(tick, 60_000 - (Date.now() % 60_000))
    }
    tick()
    return () => clearTimeout(id)
  })
  return (
    <button
      type="button"
      class="menubar-clock"
      title={i18n.t().clockTitle}
      aria-label={i18n.t().clock.open}
      onClick={(e) => wm.openLocal(clockSpec, e.currentTarget)}
    >
      <time>{now() ? i18n.clock(now()!) : ""}</time>
    </button>
  )
}
