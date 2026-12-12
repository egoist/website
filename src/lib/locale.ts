/**
 * Which language a visitor reads, from their cookie or their browser's
 * languages. Shared by the app and the Worker, which picks the English or
 * Chinese build of a static page before it's sent.
 */
export type Locale = "en" | "zh"
export type LangPref = "auto" | Locale
// kept from an earlier version, so a choice already made still counts
export const LANG_COOKIE = "egoistos-lang"
export const LANG_PREFS: LangPref[] = ["auto", "en", "zh"]

export const isPref = (v: unknown): v is LangPref => v === "auto" || v === "en" || v === "zh"

/** the first of the visitor's languages we speak, English otherwise */
export function pickLocale(languages: readonly string[]): Locale {
  for (const lang of languages) {
    const l = lang.toLowerCase()
    if (l.startsWith("zh")) return "zh"
    if (l.startsWith("en")) return "en"
  }
  return "en"
}

export const fromAcceptLanguage = (header: string | null | undefined) =>
  pickLocale(
    (header ?? "")
      .split(",")
      .map((part) => {
        const [tag, q] = part.trim().split(";q=")
        return { tag: tag ?? "", q: q ? Number(q) : 1 }
      })
      .filter((p) => p.tag)
      .sort((a, b) => b.q - a.q)
      .map((p) => p.tag),
  )

export const readCookie = (cookies: string | null | undefined, name: string) =>
  cookies?.match(new RegExp(`(?:^|;\\s*)${name}=([^;]*)`))?.[1]

/** the visitor's choice and what it comes to */
export function resolveLang(cookies: string | null | undefined, acceptLanguage: string | null | undefined) {
  const saved = readCookie(cookies, LANG_COOKIE)
  const pref: LangPref = isPref(saved) ? saved : "auto"
  const locale: Locale = pref === "auto" ? fromAcceptLanguage(acceptLanguage) : pref
  return { pref, locale }
}

/* ------------------------------------------------------------------ */
/* the language is in the address: /about in English, /zh/about in 中文 */
/* ------------------------------------------------------------------ */

const ZH_PATH = /^\/zh(?=\/|$)/

export const localeOfPath = (path: string): Locale => (ZH_PATH.test(path) ? "zh" : "en")

/** the same page, without its language: /zh/about -> /about, /zh -> / */
export const stripLocale = (path: string) => path.replace(ZH_PATH, "") || "/"

/** the same page in another language: (/about, zh) -> /zh/about */
export function localizePath(path: string, locale: Locale) {
  const base = stripLocale(path)
  return locale === "zh" ? `/zh${base === "/" ? "" : base}` : base
}
