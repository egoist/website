import { For, Show, onSettled, type Accessor } from "solid-js"
import { Page } from "~/components/Page"
import type { Post } from "~/lib/content"
import { useI18n } from "~/lib/i18n"

export function PostPage(props: { post: Accessor<Post> }) {
  const post = props.post
  const i18n = useI18n()
  let body: HTMLDivElement | undefined
  // long posts get a table of contents beside them on wide screens
  const toc = () => (post().isPage ? [] : post().headings.filter((h) => h.depth <= 3))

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
      <Show when={toc().length > 2}>
        <aside class="fixed top-40 hidden w-44 -translate-x-[calc(100%+4rem)] xl:block" aria-label={i18n.t().post.contents}>
          <ul class="space-y-2 text-[13px] leading-snug" lang={post().lang ?? undefined}>
            <For each={toc()}>
              {(heading) => (
                <li style={{ "padding-left": `${(heading.depth - 2) * 12}px` }}>
                  <a class="block text-faint transition-colors duration-200 hover:text-fg" href={`#${heading.slug}`}>
                    {heading.text}
                  </a>
                </li>
              )}
            </For>
          </ul>
        </aside>
      </Show>
      <Page title={post().title} date={post().isPage ? null : post().date} lang={post().lang ?? undefined}>
        <div class="prose" ref={(el) => (body = el)} innerHTML={post().html} />
      </Page>
    </>
  )
}
