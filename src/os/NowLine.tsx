import { Show, createSignal, onSettled } from "solid-js"
import { site } from "~/config"
import { useI18n } from "./i18n"

type PushEvent = { type: string; repo: { name: string }; created_at: string }

const CACHE_KEY = "now-line:last-push"
const CACHE_MS = 10 * 60 * 1000
const MAX_AGE_MS = 30 * 24 * 60 * 60 * 1000

const ago = (ms: number, say: (n: number, unit: "m" | "h" | "d") => string) => {
  const m = Math.max(1, Math.round(ms / 60_000))
  if (m < 60) return say(m, "m")
  const h = Math.round(m / 60)
  if (h < 24) return say(h, "h")
  return say(Math.round(h / 24), "d")
}

const forkChecks = new Map<string, Promise<boolean>>()
const isFork = (repo: string) => {
  let check = forkChecks.get(repo)
  if (!check) {
    check = fetch(`https://api.github.com/repos/${repo}`)
      .then((res) => (res.ok ? (res.json() as Promise<{ fork?: boolean }>) : { fork: true }))
      .then((data) => data.fork === true)
      .catch(() => true)
    forkChecks.set(repo, check)
  }
  return check
}

async function lastPush(user: string): Promise<PushEvent | null> {
  try {
    const raw = sessionStorage.getItem(CACHE_KEY)
    if (raw) {
      const { at, event } = JSON.parse(raw)
      if (Date.now() - at < CACHE_MS) return event
    }
  } catch {}
  const res = await fetch(`https://api.github.com/users/${user}/events/public?per_page=30`)
  if (!res.ok) return null
  let event: PushEvent | null = null
  for (const e of (await res.json()) as PushEvent[]) {
    if (e.type !== "PushEvent") continue
    // pushes to someone's fork (e.g. maintainer edits on a PR branch) aren't my own work
    if (!e.repo.name.startsWith(`${user}/`) && (await isFork(e.repo.name))) continue
    event = e
    break
  }
  try {
    sessionStorage.setItem(CACHE_KEY, JSON.stringify({ at: Date.now(), event }))
  } catch {}
  return event
}

/** "pushed to mygo 3h ago": what I was last up to on GitHub */
export function NowLine() {
  const i18n = useI18n()
  const [push, setPush] = createSignal<{ repo: string; label: string; age: number } | null>(null, {
    ownedWrite: true,
  })
  onSettled(() => {
    const user = site.github
    lastPush(user)
      .then((event) => {
        if (!event) return
        const age = Date.now() - new Date(event.created_at).getTime()
        if (age > MAX_AGE_MS) return
        const repo = event.repo.name
        setPush({ repo, label: repo.startsWith(`${user}/`) ? repo.slice(user.length + 1) : repo, age })
      })
      .catch(() => {})
  })
  return (
    <Show when={push()}>
      {(p) => (
        <span class="now-line" aria-live="polite">
          {/* green only while it's actually recent */}
          <Show when={p().age < 24 * 60 * 60 * 1000}>
            <span class="now-dot" aria-hidden="true" />
          </Show>
          <span>
            {(() => {
              const [before, , after] = i18n.t().pushed(p().label, ago(p().age, i18n.t().ago))
              return (
                <>
                  {before}
                  <a class="now-link" href={`https://github.com/${p().repo}`} target="_blank" rel="noopener">
                    {p().label}
                  </a>
                  {after}
                </>
              )
            })()}
          </span>
        </span>
      )}
    </Show>
  )
}
