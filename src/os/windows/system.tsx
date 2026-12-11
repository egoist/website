import { For } from "solid-js"
import { projects, type Project } from "~/lib/projects"
import { Body, Status, type ViewProps } from "../chrome"
import { Glyph } from "../Glyph"
import { useI18n } from "../i18n"
import { formatShortcut } from "@ui-sdk/core/shortcuts"
import { CLOSE_SHORTCUT, useWM } from "../wm"
import { STICKER } from "./home"

export const appSpec = (p: Project) => ({
  id: `app:${p.id}`,
  kind: "app" as const,
  title: `${p.name} Info`,
  width: 380,
  data: p.id,
})

export function AppInfo(props: ViewProps<string>) {
  const wm = useWM()
  const i18n = useI18n()
  const t = () => i18n.t().app
  const app = () => projects.find((p) => p.id === props.win.data)!
  return (
    <Body class="info" style={{ "--app": app().accent } as any}>
      <div class="info-head">
        <img src={app().icon} alt="" width="72" height="72" class="info-icon" />
        <div class="min-w-0">
          <h3 class="info-name">{app().name}</h3>
          <p class="info-kind">{t().kind}</p>
        </div>
      </div>
      <p class="info-desc">{i18n.locale() === "zh" ? app().descZh : app().desc}</p>
      <dl class="info-meta">
        <dt>{t().where}</dt>
        <dd>{new URL(app().url).host}</dd>
        <dt>{t().label}</dt>
        <dd>
          <span class="info-swatch" /> {app().accent}
        </dd>
      </dl>
      <div class="btns">
        <button type="button" class="btn" onClick={() => wm.close(props.win.id)}>
          {t().close}
        </button>
        <a class="btn btn--default" href={app().url} target="_blank" rel="noopener">
          {t().launch}
        </a>
      </div>
    </Body>
  )
}

const usage = [58, 21, 17, 4]

export function AboutOS(props: ViewProps<{ posts: number; images: number }>) {
  const i18n = useI18n()
  const t = () => i18n.t().aboutOS
  return (
    <Body class="about-os">
      <div class="about-os-head">
        <img src={STICKER} alt="" width="88" height="88" class="about-os-face" />
        <div>
          <p class="about-os-name">EgoistOS</p>
          <p class="about-os-ver">{t().version}</p>
        </div>
      </div>
      <dl class="about-os-specs">
        <dt>{t().memory}</dt>
        <dd>{i18n.t().stats(projects.length, props.win.data?.posts ?? 0, props.win.data?.images ?? 0)}</dd>
        <dt>{t().runningOn}</dt>
        <dd>Solid 2 · TanStack Start · Cloudflare</dd>
        <dt>{t().unused}</dt>
        <dd>{t().freeTime}</dd>
      </dl>
      <ul class="about-os-usage">
        <For each={usage}>
          {(value, i) => (
            <li>
              <span>{t().usage[i()]}</span>
              <span class="about-os-bar" style={{ "--v": `${value}%` }} />
              <span>{value}%</span>
            </li>
          )}
        </For>
      </ul>
      <p class="about-os-foot">
        © {new Date().getFullYear()} EGOIST · {t().foot}
      </p>
    </Body>
  )
}

const bugs = [
  "undefined is not a function.log",
  "works-on-my-machine.patch",
  "TODO-final-final-v2.md",
  "fix later (2019).txt",
  "node_modules",
  "it was DNS.pcap",
]

export function Trash(_props: ViewProps) {
  const i18n = useI18n()
  return (
    <>
      <Body class="trash-list">
        <For each={bugs}>
          {(name) => (
            <div class="trash-row">
              <Glyph name={name === "node_modules" ? "folder" : "doc"} class="trash-glyph" />
              <span>{name}</span>
              <span class="trash-size">{name === "node_modules" ? i18n.t().trash.count : "—"}</span>
            </div>
          )}
        </For>
      </Body>
      <Status>
        <span>{i18n.t().trash.count}</span>
        <span>{i18n.t().trash.status}</span>
      </Status>
    </>
  )
}

export function EmptyBugs(props: ViewProps) {
  const wm = useWM()
  const i18n = useI18n()
  const t = () => i18n.t().emptyBugs
  return (
    <Body class="alert-body">
      <div class="alert">
        <Glyph name="alert" class="alert-glyph" />
        <div>
          <p class="alert-title">{t().title}</p>
          <p class="alert-text">{t().text}</p>
        </div>
      </div>
      <div class="btns btns--pad">
        <button type="button" class="btn btn--default" onClick={() => wm.close(props.win.id)}>
          {t().ok}
        </button>
      </div>
    </Body>
  )
}

export function Missing(props: ViewProps<string>) {
  const wm = useWM()
  const i18n = useI18n()
  const t = () => i18n.t().missing
  return (
    <Body class="alert-body">
      <div class="alert">
        <Glyph name="alert" class="alert-glyph" />
        <div>
          <p class="alert-title">{t().title}</p>
          <p class="alert-text">{t().text(props.win.data ?? "")}</p>
        </div>
      </div>
      <div class="btns btns--pad">
        <button type="button" class="btn btn--default" onClick={() => wm.close(props.win.id)}>
          {t().ok}
        </button>
      </div>
    </Body>
  )
}

export const shortcutsSpec = {
  id: "shortcuts",
  kind: "shortcuts" as const,
  title: "Keyboard Shortcuts",
  width: 460,
}

const ARROWS = { all: "←↑→↓", across: "← →", updown: "↑ ↓" }
/** a modifier on its own, written the platform's way: "⌥" on a Mac, "Alt+" elsewhere */
const modifier = (mods: string) => formatShortcut(`${mods}+a`).replace(/A(⁩)?$/, "$1")

/** every shortcut on the desktop, including the ones its parts handle themselves */
export function Shortcuts(_props: ViewProps) {
  const i18n = useI18n()
  const t = () => i18n.t().shortcuts
  const key = (shortcut: string) => formatShortcut(shortcut)
  const groups = () => [
    {
      title: t().groups.windows,
      rows: [
        { label: t().close, keys: [key(CLOSE_SHORTCUT)] },
        { label: t().help, keys: ["?"] },
        { label: t().shade, text: t().doubleClickTitle },
      ],
    },
    {
      title: t().groups.desktop,
      rows: [
        { label: t().open, keys: [key("enter")] },
        { label: t().moveIcons, keys: [ARROWS.all] },
        { label: t().selectAll, keys: [key("mod+a")] },
        { label: t().nudge, keys: [modifier("alt") + ARROWS.all] },
        { label: t().nudgeMore, keys: [modifier("alt+shift") + ARROWS.all] },
        { label: t().cancelDrag, keys: [key("escape")] },
      ],
    },
    {
      title: t().groups.writing,
      rows: [
        { label: t().movePosts, keys: [ARROWS.updown] },
        { label: t().readPost, keys: [key("enter")] },
      ],
    },
    {
      title: t().groups.viewer,
      rows: [
        { label: t().browse, keys: [ARROWS.across] },
        { label: t().closeViewer, keys: [key("escape")] },
      ],
    },
    {
      title: t().groups.dock,
      rows: [{ label: t().moveDock, keys: [ARROWS.across] }],
    },
  ]

  return (
    <>
      <Body class="keys">
        <For each={groups()}>
          {(group) => (
            <section class="keys-group">
              <h3 class="keys-title">{group.title}</h3>
              <dl class="keys-list">
                <For each={group.rows}>
                  {(row) => (
                    <div class="keys-row">
                      <dt>{row.label}</dt>
                      <dd>
                        {row.keys ? (
                          <For each={row.keys}>{(k) => <kbd class="kbd">{k}</kbd>}</For>
                        ) : (
                          <span class="keys-text">{row.text}</span>
                        )}
                      </dd>
                    </div>
                  )}
                </For>
              </dl>
            </section>
          )}
        </For>
      </Body>
      <Status>
        <span>{t().footer}</span>
      </Status>
    </>
  )
}
