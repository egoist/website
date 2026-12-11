import type { JSX } from "@solidjs/web"
import { Show } from "solid-js"
import { site } from "~/config"
import { useI18n } from "~/lib/i18n"

/** a page's main column: its title and date, then whatever it holds */
export function Page(props: { title?: string; date?: string | null; lang?: string; children: JSX.Element }) {
  const i18n = useI18n()
  return (
    <main class="reveal mt-20 sm:mt-24" lang={props.lang}>
      <Show when={props.title || props.date}>
        <header class="mb-12">
          <Show when={props.title}>
            <h1 class="text-[22px] font-semibold leading-tight tracking-tight text-balance">{props.title}</h1>
          </Show>
          <Show when={props.date}>
            {(date) => (
              <time datetime={date().slice(0, 10)} class="mt-2 block text-sm text-muted tabular-nums">
                {i18n.date(date(), "long")}
              </time>
            )}
          </Show>
        </header>
      </Show>
      <div>{props.children}</div>
    </main>
  )
}

export function Footer() {
  const i18n = useI18n()
  const t = () => i18n.t().footer
  return (
    <footer class="site-footer mt-28 flex items-center justify-between text-[13px] text-faint">
      <span>&copy; {new Date().getFullYear()} EGOIST</span>
      <div class="flex gap-4">
        <a href={`https://github.com/${site.github}`} class="transition-colors hover:text-fg">
          {t().github}
        </a>
        <a href={`https://x.com/${site.twitter}`} class="transition-colors hover:text-fg">
          {t().x}
        </a>
        <a href={`mailto:${site.email}`} class="transition-colors hover:text-fg">
          {t().email}
        </a>
      </div>
    </footer>
  )
}

/** a labelled block on the home page: the year beside its posts */
export function PageSection(props: { title: string; children: JSX.Element }) {
  return (
    <section class="grid gap-3 sm:grid-cols-[7rem_1fr] sm:gap-6">
      <h2 class="text-sm text-muted sm:leading-7">{props.title}</h2>
      <div class="min-w-0">{props.children}</div>
    </section>
  )
}
