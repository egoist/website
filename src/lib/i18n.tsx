/**
 * The site speaks English and 简体中文, each at its own address: /about and
 * /zh/about. Which one you're sent to is your choice, "auto" by default, which
 * follows the browser's languages; the Worker redirects to it (src/server.ts).
 * Switching language moves to the other address without reloading the page.
 */
import { createContext, createSignal, useContext } from "solid-js"
import { isPref, LANG_COOKIE, localeOfPath, localizePath, pickLocale, readCookie, type LangPref, type Locale } from "./locale"

export { LANG_PREFS, type LangPref, type Locale } from "./locale"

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
    description: "A living document of the tools, software, and hardware I use for development",
    note: "",
  },

  donate: {
    title: "Donate",
    intro: ["I’m truly grateful to all the wonderful humans and companies supporting my open source work on ", ""],
    thanksAlt: "thanks in multiple languages",
    wechat: "You can also sponsor me via WeChat Pay:",
    wechatAlt: "WeChat Pay QR code",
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
    description: "我开发时用的工具、软件和硬件，持续更新",
    note: "下面的清单只有英文版。",
  },

  donate: {
    title: "赞助",
    intro: ["衷心感谢所有通过 ", " 支持我开源工作的朋友和公司。"],
    thanksAlt: "用多种语言写的“谢谢”",
    wechat: "也可以通过微信赞助我：",
    wechatAlt: "微信支付收款码",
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

/**
 * `path`: the address shown, which carries the language. `navigate`: how to
 * move to the same page in the other language.
 */
export function createI18n(opts: { path: () => string; navigate: (href: string) => void }) {
  // a static page is the same for everyone, so the choice is read once in the
  // browser (sync); until then the picker shows the default
  const [pref, setPrefSignal] = createSignal<LangPref>("auto", { ownedWrite: true })
  const locale = (): Locale => localeOfPath(opts.path())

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
    /** an address of this site, in the language being read: /about -> /zh/about */
    href: (path: string) => localizePath(path, locale()),
    /** show the language this visitor chose in the picker */
    sync() {
      const saved = readCookie(document.cookie, LANG_COOKIE)
      setPrefSignal(isPref(saved) ? saved : "auto")
    },
    /** pick a language, and go to this page in it; "auto" follows the browser */
    setPref(next: LangPref) {
      const resolved = next === "auto" ? pickLocale(navigator.languages ?? [navigator.language]) : next
      document.cookie = `${LANG_COOKIE}=${next}; path=/; max-age=31536000; samesite=lax`
      setPrefSignal(next)
      if (resolved !== locale()) {
        opts.navigate(localizePath(location.pathname, resolved) + location.search + location.hash)
      }
    },
  }
}

export type I18n = ReturnType<typeof createI18n>
const I18nContext = createContext<I18n>()
export const I18nProvider = I18nContext
export const useI18n = () => useContext(I18nContext)!
export const htmlLangOf = (locale: Locale) => dicts[locale].htmlLang
/** the strings of a language, for what's decided outside a component (page titles) */
export const dictOf = (locale: Locale) => dicts[locale]
