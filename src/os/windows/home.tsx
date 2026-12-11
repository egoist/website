import { For, createSignal, onSettled } from "solid-js"
import { Listbox, ListboxGroup, ListboxGroupLabel, ListboxItem } from "@ui-sdk/solid/listbox"
import { projects } from "~/lib/projects"
import type { PostMeta } from "~/server/content"
import { Body, Status, type ViewProps } from "../chrome"
import { Glyph } from "../Glyph"
import { useI18n } from "../i18n"
import { useWM } from "../wm"

export const STICKER = "/gallery/2026-12-10-202850-sunglasses-against-yellow-background-480.webp"
const STICKER_BASE = "/gallery/2026-12-10-202850-sunglasses-against-yellow-background"
const STICKER_SET = [480, 900, 1254].map((w) => `${STICKER_BASE}-${w}.webp ${w}w`).join(", ")

type HomeData = { posts: PostMeta[]; galleryCount: number }

export function Welcome(props: ViewProps<HomeData>) {
  const i18n = useI18n()
  const t = () => i18n.t()
  return (
    <>
      <Body class="welcome">
        <p class="welcome-kicker">
          {t().welcome.kicker}
          <span class="welcome-cursor" aria-hidden="true" />
        </p>
        <h1 class="welcome-name" aria-label="EGOIST">
          <For each={"EGOIST".split("")}>{(char) => <span aria-hidden="true">{char}</span>}</For>
        </h1>
        <p class="welcome-tagline">
          {t().welcome.tagline[0]}
          <span class="hl">{t().welcome.tagline[1]}</span>
          {t().welcome.tagline[2]}
          <span class="welcome-u">{t().welcome.tagline[3]}</span>
          {t().welcome.tagline[4]}
        </p>
      </Body>
      <Status>
        <span>
          {t().stats(projects.length, props.win.data?.posts.length ?? 0, props.win.data?.galleryCount ?? 0)}
        </span>
        <span>{t().flying}</span>
      </Status>
    </>
  )
}

export function Me(_props: ViewProps) {
  const wm = useWM()
  const i18n = useI18n()
  // the browser picks a file for the size the picture is shown at: the small
  // one normally, a sharper one when the window is zoomed
  const [shown, setShown] = createSignal(250, { ownedWrite: true })
  let img: HTMLImageElement | undefined
  onSettled(() => {
    if (!img) return
    const ro = new ResizeObserver(([entry]) => {
      const box = entry!.contentRect
      setShown(Math.round(Math.min(box.width, box.height)))
    })
    ro.observe(img)
    return () => ro.disconnect()
  })
  return (
    <>
      <Body class="me">
        <a
          href="/gallery"
          class="me-photo"
          aria-label={i18n.t().me.open}
          onClick={(e) => {
            e.preventDefault()
            wm.navigateTo("/gallery", { from: e.currentTarget })
          }}
        >
          <img
            ref={(el) => (img = el)}
            src={`${STICKER_BASE}-480.webp`}
            srcset={STICKER_SET}
            sizes={`${shown()}px`}
            alt={i18n.t().me.alt}
            width="1254"
            height="1254"
          />
        </a>
      </Body>
      <Status>
        <span>1254 × 1254</span>
        <span>{i18n.t().me.caption}</span>
      </Status>
    </>
  )
}

const isZh = (post: PostMeta) => Boolean(post.lang?.toLowerCase().startsWith("zh"))

export function Writing(props: ViewProps<HomeData>) {
  const wm = useWM()
  const i18n = useI18n()
  const t = () => i18n.t()
  const [selected, setSelected] = createSignal<string | null>(null)
  const years = () => {
    const groups = new Map<string, PostMeta[]>()
    for (const post of props.win.data?.posts ?? []) {
      const year = post.date!.slice(0, 4)
      groups.set(year, [...(groups.get(year) ?? []), post])
    }
    return [...groups.entries()]
  }
  const title = (slug: string) => props.win.data?.posts.find((p) => p.slug === slug)?.title ?? ""
  const read = (slug: string, from?: Element | null) => wm.navigateTo(`/${slug}`, { from })

  return (
    <>
      <div class="cols" aria-hidden="true">
        <For each={t().writing.cols}>{(col) => <span>{col}</span>}</For>
      </div>
      <Body class="writing">
        <Listbox
          aria-label={t().writing.label}
          class="files"
          onValueChange={(value) => setSelected(typeof value === "string" ? value : null)}
        >
          <For each={years()}>
            {([year, posts]) => (
              <ListboxGroup class="files-group">
                <ListboxGroupLabel class="files-year">{year}</ListboxGroupLabel>
                <For each={posts}>
                  {(post) => (
                    <ListboxItem
                      value={post.slug}
                      label={post.title}
                      class="row"
                      lang={post.lang ?? undefined}
                      onDblClick={(e: MouseEvent) => read(post.slug, e.currentTarget as Element)}
                      onKeyDown={(e: KeyboardEvent) => {
                        if (e.key === "Enter") {
                          e.preventDefault()
                          read(post.slug, e.currentTarget as Element)
                        }
                      }}
                      onPointerUp={(e: PointerEvent) => {
                        // one tap is enough on touch screens
                        if (e.pointerType !== "mouse") read(post.slug, e.currentTarget as Element)
                      }}
                    >
                      <span class="row-name">
                        <Glyph name="doc" class="row-glyph" />
                        <span>{post.title}</span>
                      </span>
                      <span class="row-meta">{t().writing.lang(isZh(post))}</span>
                      <time class="row-meta" datetime={post.date!.slice(0, 10)}>
                        {i18n.date(post.date!)}
                      </time>
                    </ListboxItem>
                  )}
                </For>
              </ListboxGroup>
            )}
          </For>
        </Listbox>
      </Body>
      <Status>
        <span>{selected() ? t().writing.selected(title(selected()!)) : t().writing.hint}</span>
        <a href="/rss.xml" class="link">
          RSS ↗
        </a>
      </Status>
    </>
  )
}
