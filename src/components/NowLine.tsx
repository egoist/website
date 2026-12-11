import { Show, createSignal, onSettled } from "solid-js"
import { site } from "~/config"
import { useI18n } from "~/lib/i18n"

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

/** where I am, for the local time at the end of the line */
const TIME_ZONE = "Asia/Shanghai"
const clock = new Intl.DateTimeFormat("en-GB", {
  timeZone: TIME_ZONE,
  hour: "2-digit",
  minute: "2-digit",
  timeZoneName: "shortOffset",
})
const now = () => clock.format(new Date()).replace("GMT", "UTC")

/** "pushed to mygo 3h ago · 14:05 UTC+8": what I'm up to, and when it is for me */
export function NowLine() {
  const i18n = useI18n()
  const [push, setPush] = createSignal<{ repo: string; label: string; age: number } | null>(null, {
    ownedWrite: true,
  })
  const [time, setTime] = createSignal(now(), { ownedWrite: true })
  onSettled(() => {
    // the server rendered its own minute; show the browser's
    setTime(now())
    const timer = setInterval(() => setTime(now()), 30_000)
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
    return () => clearInterval(timer)
  })
  return (
    <p class="now-line flex h-5 items-center gap-2 font-mono text-[12px] tracking-normal text-faint" aria-live="polite">
      <Show when={push()}>
        {(p) => (
          <>
            {/* green only while it's actually recent */}
            <Show when={p().age < 24 * 60 * 60 * 1000}>
              <span class="size-1.5 shrink-0 rounded-full bg-[#34d058]" aria-hidden="true" />
            </Show>
            <span>
              {(() => {
                const [before, , after] = i18n.t().pushed(p().label, ago(p().age, i18n.t().ago))
                return (
                  <>
                    {before}
                    <a class="text-muted transition-colors hover:text-fg" href={`https://github.com/${p().repo}`}>
                      {p().label}
                    </a>
                    {after}
                  </>
                )
              })()}
            </span>
            <span aria-hidden="true">·</span>
          </>
        )}
      </Show>
      <span>{time()}</span>
    </p>
  )
}
