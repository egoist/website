import { For, createSignal, onSettled } from "solid-js"
import { Body, Status, type ViewProps } from "../chrome"
import { useI18n } from "../i18n"

/** where EGOIST lives: China doesn't change its clocks, so it's always UTC+8 */
const TIME_ZONE = "Asia/Shanghai"
const OFFSET_MIN = 8 * 60

export const clockSpec = { id: "clock", kind: "clock" as const, title: "Clock", width: 300 }

/** hours, minutes and seconds on EGOIST's wall clock */
function wallClock(now: Date) {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: TIME_ZONE,
    hour: "numeric",
    minute: "numeric",
    second: "numeric",
    hourCycle: "h23",
  }).formatToParts(now)
  const get = (type: string) => Number(parts.find((p) => p.type === type)?.value ?? 0)
  return { h: get("hour"), m: get("minute"), s: get("second") }
}

/** a desk clock: the analog face and EGOIST's time, with yours beside it */
export function Clock(_props: ViewProps) {
  const i18n = useI18n()
  const t = () => i18n.t().clock
  const [now, setNow] = createSignal(new Date(), { ownedWrite: true })

  onSettled(() => {
    // tick on the second, not wherever the window happened to open
    let id: ReturnType<typeof setTimeout>
    const tick = () => {
      setNow(new Date())
      id = setTimeout(tick, 1000 - (Date.now() % 1000))
    }
    id = setTimeout(tick, 1000 - (Date.now() % 1000))
    return () => clearTimeout(id)
  })

  const tag = () => (i18n.locale() === "zh" ? "zh-CN" : "en-US")
  const time = (timeZone?: string) =>
    new Intl.DateTimeFormat(tag(), { timeZone, hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(now())
  const seconds = () => String(wallClock(now()).s).padStart(2, "0")
  const date = () =>
    new Intl.DateTimeFormat(tag(), { timeZone: TIME_ZONE, weekday: "short", month: "short", day: "numeric" }).format(
      now(),
    )

  // how far EGOIST's clock is from the visitor's
  const relation = () => {
    const diff = (OFFSET_MIN + now().getTimezoneOffset()) / 60
    if (diff === 0) return t().same
    // some zones sit on the half or quarter hour, like India's +5:30
    const hours = t().hours(Math.round(Math.abs(diff) * 10) / 10)
    return diff > 0 ? t().ahead(hours) : t().behind(hours)
  }

  const hands = () => {
    const { h, m, s } = wallClock(now())
    return { hour: (h % 12) * 30 + m * 0.5, minute: m * 6 + s * 0.1, second: s * 6 }
  }
  const asleep = () => {
    const { h } = wallClock(now())
    return h >= 1 && h < 8
  }

  return (
    <>
      <Body class="clock">
        <svg class="clock-face" viewBox="0 0 100 100" shape-rendering="crispEdges" aria-hidden="true">
          <circle cx="50" cy="50" r="46" class="clock-dial" />
          <For each={Array.from({ length: 12 }, (_, i) => i)}>
            {(i) => (
              <rect
                x={i % 3 === 0 ? 47.5 : 48.5}
                y="8"
                width={i % 3 === 0 ? 5 : 3}
                height={i % 3 === 0 ? 9 : 5}
                class="clock-tick"
                transform={`rotate(${i * 30} 50 50)`}
              />
            )}
          </For>
          <rect x="47" y="27" width="6" height="26" class="clock-hand" transform={`rotate(${hands().hour} 50 50)`} />
          <rect x="48" y="15" width="4" height="38" class="clock-hand" transform={`rotate(${hands().minute} 50 50)`} />
          <rect x="49" y="12" width="2" height="44" class="clock-second" transform={`rotate(${hands().second} 50 50)`} />
          <rect x="46" y="46" width="8" height="8" class="clock-hand" />
        </svg>

        <div class="clock-read">
          <p class="clock-label">{t().egoist}</p>
          <p class="clock-time">
            {time(TIME_ZONE)}
            <span class="clock-sec">:{seconds()}</span>
          </p>
          <p class="clock-date">{date()} · UTC+8</p>
        </div>

        <dl class="clock-yours">
          <dt>{t().yours}</dt>
          <dd>{time()}</dd>
          <dt />
          <dd>{relation()}</dd>
        </dl>
      </Body>
      <Status>
        <span>{asleep() ? t().asleep : t().awake}</span>
      </Status>
    </>
  )
}
