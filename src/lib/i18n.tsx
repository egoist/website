/**
 * The site speaks English and 简体中文. The choice is "auto" by default, which
 * follows the browser's languages. The server reads the same answer from the
 * cookie and Accept-Language, so the first paint is already in the right
 * language and switching never reloads the page.
 */
import { createServerFn } from "@tanstack/solid-start"
import { createContext, createSignal, useContext } from "solid-js"

export type Locale = "en" | "zh"
export type LangPref = "auto" | Locale
// kept from an earlier version, so a choice already made still counts
export const LANG_COOKIE = "egoistos-lang"
export const LANG_PREFS: LangPref[] = ["auto", "en", "zh"]

const isPref = (v: unknown): v is LangPref => v === "auto" || v === "en" || v === "zh"

/** the first of the visitor's languages we speak, English otherwise */
export function pickLocale(languages: readonly string[]): Locale {
  for (const lang of languages) {
    const l = lang.toLowerCase()
    if (l.startsWith("zh")) return "zh"
    if (l.startsWith("en")) return "en"
  }
  return "en"
}

const fromAcceptLanguage = (header: string | undefined) =>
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

/** what the server needs to render the page as this visitor will see it */
export const getLang = createServerFn().handler(async () => {
  const { getCookie, getRequestHeader } = await import("@tanstack/solid-start/server")
  const saved = getCookie(LANG_COOKIE)
  const pref: LangPref = isPref(saved) ? saved : "auto"
  const locale: Locale = pref === "auto" ? fromAcceptLanguage(getRequestHeader("accept-language")) : pref
  return { pref, locale }
})

/* ------------------------------------------------------------------ */
/* strings                                                             */
/* ------------------------------------------------------------------ */

const en = {
  htmlLang: "en",
  lang: {
    label: "Language",
    names: { auto: "Auto", en: "English", zh: "中文" } as Record<LangPref, string>,
  },

  nav: { about: "About", uses: "Uses", gallery: "Gallery", donate: "Donate", rss: "RSS" },
  menu: { open: "Open menu", close: "Close menu", openWord: "Menu", closeWord: "Close", label: "Navigation" },
  footer: { github: "GitHub", x: "X", email: "Email" },

  tagline: "I'm invented by a thing inventor to invent things using thing inventor.",
  projects: "Projects",
  /** before, the repo, after: the repo is a link */
  pushed: (repo: string, ago: string): readonly [string, string, string] => ["pushed to ", repo, ` ${ago}`],
  ago: (n: number, unit: "m" | "h" | "d") => `${n}${unit} ago`,

  post: { contents: "On this page" },

  uses: {
    title: "Uses",
    note: "",
  },

  donate: {
    title: "Donate",
    intro: ["I’m truly grateful to all the wonderful humans and companies supporting my open source work on ", ""],
    thanksAlt: "thanks in multiple languages",
    other: "Other",
    tier: (n: number) => `$${n} / month`,
    empty: "The sponsor list is taking a nap. Try again later.",
    avatar: (login: string) => `profile image of ${login}`,
  },

  gallery: {
    title: "Gallery",
    intro: "Every image I made for my character and other stuff.",
    count: (n: string) => `${n} images`,
    hint: " · click to view, ← → to browse",
    open: (i: number, n: number, alt: string) => `Open image ${i} of ${n}: ${alt}`,
    viewer: "Image viewer",
    close: "Close",
    prev: "Previous image",
    next: "Next image",
  },

  notFound: {
    title: "Page not found",
    text: (path: string) => `There's nothing at ${path}. It may have moved, or it never existed.`,
    home: "Back home",
  },
}

export type Dict = typeof en

const zh: Dict = {
  htmlLang: "zh-CN",
  lang: {
    label: "语言",
    names: { auto: "自动", en: "English", zh: "中文" },
  },

  nav: { about: "关于", uses: "装备", gallery: "相册", donate: "赞助", rss: "RSS" },
  menu: { open: "打开菜单", close: "关闭菜单", openWord: "菜单", closeWord: "关闭", label: "导航" },
  footer: { github: "GitHub", x: "X", email: "邮箱" },

  // keeps the English tongue-twister: "thing inventor" is literally a thing
  // that invents things, and the narrator ends up being one too
  tagline: "我是被发明东西的东西发明出来、用发明东西的东西来发明东西的东西。",
  projects: "项目",
  pushed: (repo, ago) => [`${ago}推送到 `, repo, ""],
  ago: (n, unit) => `${n} ${{ m: "分钟", h: "小时", d: "天" }[unit]}前`,

  post: { contents: "本页目录" },

  uses: {
    title: "装备",
    note: "下面的清单只有英文版。",
  },

  donate: {
    title: "赞助",
    intro: ["衷心感谢所有通过 ", " 支持我开源工作的朋友和公司。"],
    thanksAlt: "用多种语言写的“谢谢”",
    other: "其他",
    tier: (n) => `$${n} / 月`,
    empty: "赞助者名单在打盹，稍后再来看看。",
    avatar: (login) => `${login} 的头像`,
  },

  gallery: {
    title: "相册",
    intro: "我为我的角色和其他东西画的所有图。",
    count: (n) => `${n} 张图片`,
    hint: " · 点击查看，← → 翻页",
    open: (i, n, alt) => `打开第 ${i} 张，共 ${n} 张：${alt}`,
    viewer: "图片查看器",
    close: "关闭",
    prev: "上一张",
    next: "下一张",
  },

  notFound: {
    title: "页面不存在",
    text: (path) => `${path} 这里什么都没有。它可能被移走了，也可能从未存在过。`,
    home: "回到首页",
  },
}

const dicts: Record<Locale, Dict> = { en, zh }

/* ------------------------------------------------------------------ */
/* context                                                             */
/* ------------------------------------------------------------------ */

export function createI18n(initial: { pref: LangPref; locale: Locale }) {
  const [pref, setPrefSignal] = createSignal<LangPref>(initial.pref, { ownedWrite: true })
  const [locale, setLocale] = createSignal<Locale>(initial.locale, { ownedWrite: true })

  const dates = {
    en: {
      short: new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", timeZone: "UTC" }),
      long: new Intl.DateTimeFormat("en-US", { month: "long", day: "numeric", year: "numeric", timeZone: "UTC" }),
    },
    zh: {
      short: new Intl.DateTimeFormat("zh-CN", { month: "long", day: "numeric", timeZone: "UTC" }),
      long: new Intl.DateTimeFormat("zh-CN", { year: "numeric", month: "long", day: "numeric", timeZone: "UTC" }),
    },
  }

  return {
    pref,
    locale,
    t: () => dicts[locale()],
    date: (iso: string, style: "short" | "long" = "short") => dates[locale()][style].format(new Date(iso)),
    /**
     * Static pages are built in English, without the visitor's cookie: once
     * in the browser, switch to the language they actually asked for.
     */
    sync() {
      const saved = document.cookie.match(new RegExp(`(?:^|; )${LANG_COOKIE}=([^;]*)`))?.[1]
      const next: LangPref = isPref(saved) ? saved : "auto"
      const resolved = next === "auto" ? pickLocale(navigator.languages ?? [navigator.language]) : next
      document.documentElement.lang = dicts[resolved].htmlLang
      setPrefSignal(next)
      setLocale(resolved)
    },
    /** pick a language; "auto" follows the browser */
    setPref(next: LangPref) {
      const resolved = next === "auto" ? pickLocale(navigator.languages ?? [navigator.language]) : next
      document.cookie = `${LANG_COOKIE}=${next}; path=/; max-age=31536000; samesite=lax`
      document.documentElement.lang = dicts[resolved].htmlLang
      setPrefSignal(next)
      setLocale(resolved)
    },
  }
}

/**
 * Runs in <head>, before anything paints. A static page is built in English;
 * if this visitor reads Chinese, hide the page until it has switched, so they
 * never see the English first. Shows anyway after a moment if scripts fail.
 */
export const LANG_CHECK_SCRIPT = `(()=>{try{var d=document.documentElement,m=document.cookie.match(/(?:^|; )${LANG_COOKIE}=(en|zh)/),l=m?m[1]:((navigator.languages||[navigator.language]).map(function(x){x=x.toLowerCase();return x.indexOf("zh")===0?"zh":x.indexOf("en")===0?"en":""}).filter(Boolean)[0]||"en");if((l==="zh"?"zh-CN":"en")!==d.lang)d.classList.add("lang-pending")}catch(e){}})()`

export type I18n = ReturnType<typeof createI18n>
const I18nContext = createContext<I18n>()
export const I18nProvider = I18nContext
export const useI18n = () => useContext(I18nContext)!
export const htmlLangOf = (locale: Locale) => dicts[locale].htmlLang
