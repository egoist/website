import { createFileRoute } from "@tanstack/solid-router"
import { For, Show } from "solid-js"
import { Page } from "~/components/Page"
import { useI18n } from "~/lib/i18n"
import { seo } from "~/lib/seo"
import { getSponsors } from "~/server/sponsors"

export const Route = createFileRoute("/donate")({
  loader: () => getSponsors(),
  head: () => seo({ title: "Donate", og: "donate" }),
  component: Donate,
})

function Donate() {
  const sponsors = Route.useLoaderData()
  const i18n = useI18n()
  const t = () => i18n.t().donate
  return (
    <Page title={t().title}>
      <div class="prose">
        <p>
          {t().intro[0]}
          <a href="https://github.com/sponsors/egoist" target="_blank" rel="nofollow noopener">
            GitHub Sponsors
          </a>
          {t().intro[1]}
        </p>
        <p>
          <img src="/media/thanks.webp" width="550" height="250" alt={t().thanksAlt} />
        </p>
      </div>
      <Show when={sponsors()?.length} fallback={<p class="mt-16 text-sm text-muted">{t().empty}</p>}>
        <div class="mt-16 space-y-14">
          <For each={sponsors()}>
            {(group) => (
              <section>
                <h3 class="mb-4 text-sm text-muted tabular-nums">
                  {group.tier === null ? t().other : t().tier(group.tier)}
                </h3>
                <ul class="space-y-4">
                  <For each={group.sponsors}>
                    {(sponsor) => (
                      <li class="flex items-start gap-3">
                        <img
                          src={sponsor.avatarUrl}
                          height={32}
                          width={32}
                          loading="lazy"
                          class="mt-0.5 size-8 shrink-0 rounded-full bg-subtle"
                          alt={t().avatar(sponsor.login)}
                        />
                        <div class="min-w-0 text-[15px] leading-6">
                          <a
                            href={`https://github.com/${sponsor.login}`}
                            rel="nofollow noopener"
                            target="_blank"
                            class="link"
                          >
                            {sponsor.name || sponsor.login}
                          </a>
                          <Show when={sponsor.name}>
                            <span class="ml-1.5 text-faint">@{sponsor.login}</span>
                          </Show>
                          <Show when={sponsor.bio || sponsor.description}>
                            {(bio) => <p class="text-sm text-muted whitespace-pre-line">{bio().replace(/\r\n/g, "\n")}</p>}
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
    </Page>
  )
}
