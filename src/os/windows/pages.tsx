import { For, Show, onSettled } from "solid-js"
import type { Post } from "~/server/content"
import type { SponsorGroup } from "~/server/sponsors"
import { Body, Status, type ViewProps } from "../chrome"
import { useI18n } from "../i18n"
import usesHtml from "./uses.html?raw"

export function PostView(props: ViewProps<Post>) {
  const i18n = useI18n()
  const post = () => props.win.data!
  let body: HTMLDivElement | undefined

  // the code frames' copy buttons ship with an inline script that innerHTML
  // never runs, so handle them here
  onSettled(() => {
    const onClick = async (e: MouseEvent) => {
      const btn = (e.target as HTMLElement).closest<HTMLButtonElement>(".expressive-code .copy button")
      if (!btn) return
      await navigator.clipboard.writeText((btn.dataset.code ?? "").replace(/\u007f/g, "\n"))
      btn.parentElement?.classList.add("is-copied")
      setTimeout(() => btn.parentElement?.classList.remove("is-copied"), 1200)
    }
    body?.addEventListener("click", onClick)
    return () => body?.removeEventListener("click", onClick)
  })

  return (
    <>
      <Body ref={(el) => (body = el)}>
        <article class="doc" lang={post().lang ?? undefined}>
          <div class="doc-inner">
            <Show when={post().date}>
              {(date) => (
                <time class="doc-date" datetime={date().slice(0, 10)}>
                  {i18n.date(date(), "long")}
                </time>
              )}
            </Show>
            <h1 class="doc-title">{post().title}</h1>
            <div class="prose" innerHTML={post().html} />
          </div>
        </article>
      </Body>
      <Status>
        <span>
          {i18n.t().post.kind(post().isPage)} · {i18n.t().post.minutes(post().minutes)}
        </span>
        <span>/{post().slug}</span>
      </Status>
    </>
  )
}

export function Uses(_props: ViewProps) {
  const i18n = useI18n()
  const t = () => i18n.t().uses
  return (
    <>
      <Body>
        <article class="doc">
          <div class="doc-inner">
            <h1 class="doc-title">{t().title}</h1>
            <Show when={t().note}>
              <p class="doc-note">{t().note}</p>
            </Show>
            {/* the list itself is only written in English */}
            <div class="prose" lang="en" innerHTML={usesHtml} />
          </div>
        </article>
      </Body>
      <Status>
        <span>{t().status[0]}</span>
        <span>{t().status[1]}</span>
      </Status>
    </>
  )
}

export function Donate(props: ViewProps<SponsorGroup[]>) {
  const i18n = useI18n()
  const t = () => i18n.t().donate
  return (
    <>
      <Body>
        <article class="doc">
          <div class="doc-inner">
            <h1 class="doc-title">{t().title}</h1>
            <div class="prose">
              <p>
                {t().intro[0]}
                <a href="https://github.com/sponsors/egoist" target="_blank" rel="noopener">
                  GitHub Sponsors
                </a>
                {t().intro[1]}
              </p>
            </div>
            <Show when={props.win.data?.length} fallback={<p class="sponsors-empty">{t().empty}</p>}>
              <div class="sponsors">
                <For each={props.win.data}>
                  {(group) => (
                    <section>
                      <h3 class="sponsors-tier">{group.tier === null ? t().other : t().tier(group.tier)}</h3>
                      <ul class="sponsors-list">
                        <For each={group.sponsors}>
                          {(sponsor) => (
                            <li>
                              <img src={sponsor.avatarUrl} width="36" height="36" loading="lazy" alt="" />
                              <div>
                                <a
                                  href={`https://github.com/${sponsor.login}`}
                                  rel="nofollow noopener"
                                  target="_blank"
                                  class="link"
                                >
                                  {sponsor.name || sponsor.login}
                                </a>
                                <Show when={sponsor.name}>
                                  <span class="sponsors-login">@{sponsor.login}</span>
                                </Show>
                                <Show when={sponsor.bio || sponsor.description}>
                                  <p>{(sponsor.bio || sponsor.description)!.replace(/\r\n/g, "\n")}</p>
                                </Show>
                              </div>
                            </li>
                          )}
                        </For>
                      </ul>
                    </section>
                  )}
                </For>
              </div>
            </Show>
          </div>
        </article>
      </Body>
      <Status>
        <span>{t().thanks}</span>
        <a href="https://github.com/sponsors/egoist" target="_blank" rel="noopener" class="link">
          GitHub Sponsors ↗
        </a>
      </Status>
    </>
  )
}
