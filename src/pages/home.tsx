import { Link } from "@tanstack/solid-router"
import { For, type Accessor } from "solid-js"
import { NowLine } from "~/components/NowLine"
import { Page, PageSection } from "~/components/Page"
import { ProjectCard } from "~/components/ProjectCard"
import type { getHome, PostMeta } from "~/lib/content"
import { useI18n } from "~/lib/i18n"
import { projects } from "~/lib/projects"

type Home = Awaited<ReturnType<typeof getHome>>

/** newest year first, each year's posts newest first */
const byYear = (posts: PostMeta[]) => {
  const years = new Map<string, PostMeta[]>()
  for (const post of posts) {
    const year = post.date!.slice(0, 4)
    years.set(year, [...(years.get(year) ?? []), post])
  }
  return [...years.entries()].sort(([a], [b]) => Number(b) - Number(a))
}

export function Home(props: { data: Accessor<Home> }) {
  const data = props.data
  const i18n = useI18n()
  return (
    <Page>
      <div class="space-y-16 text-[15px]">
        <div class="space-y-3">
          <p class="max-w-md leading-relaxed text-fg/90 text-pretty">{i18n.t().tagline}</p>
          <NowLine />
        </div>

        <section>
          <h2 class="mb-4 text-sm text-muted">{i18n.t().projects}</h2>
          <div class="grid gap-2.5 sm:grid-cols-2">
            <For each={projects}>{(project) => <ProjectCard project={project} />}</For>
          </div>
        </section>

        <div class="space-y-10">
          <For each={byYear(data().posts)}>
            {([year, posts]) => (
              <PageSection title={year}>
                <ul class="group/list">
                  <For each={posts}>
                    {(post) => (
                      <li>
                        <Link
                          to={i18n.href(`/${post.slug}`) as "/"}
                          class="flex items-baseline justify-between gap-6 py-1 leading-6 transition-opacity duration-200 group-hover/list:opacity-40 hover:opacity-100!"
                        >
                          <span class="text-pretty" lang={post.lang ?? undefined}>
                            {post.title}
                          </span>
                          <time class="shrink-0 text-[13px] text-faint tabular-nums" datetime={post.date!.slice(0, 10)}>
                            {i18n.date(post.date!)}
                          </time>
                        </Link>
                      </li>
                    )}
                  </For>
                </ul>
              </PageSection>
            )}
          </For>
        </div>
      </div>
    </Page>
  )
}
