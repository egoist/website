/**
 * EgoistOS speaks English and 简体中文. The choice is "auto" by default, which
 * follows the browser's languages. The server reads the same answer from the
 * cookie and Accept-Language, so the first paint is already in the right
 * language and switching never reloads the page.
 */
import { createServerFn } from "@tanstack/solid-start"
import { createContext, createSignal, useContext } from "solid-js"

export type Locale = "en" | "zh"
export type LangPref = "auto" | Locale
export const LANG_COOKIE = "egoistos-lang"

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

/** the desktop size the browser saw last, so the server can lay windows out for it */
export const SCREEN_COOKIE = "egoistos-screen"
export type Screen = { W: number; H: number }

const parseScreen = (value: string | undefined): Screen | undefined => {
  const m = value?.match(/^(\d{3,4})x(\d{3,4})$/)
  if (!m) return
  const [W, H] = [Number(m[1]), Number(m[2])]
  return W >= 320 && H >= 320 ? { W, H } : undefined
}

/** what the server needs to render the page as this visitor will see it */
export const getLang = createServerFn().handler(async () => {
  const { getCookie, getRequestHeader } = await import("@tanstack/solid-start/server")
  const saved = getCookie(LANG_COOKIE)
  const pref: LangPref = isPref(saved) ? saved : "auto"
  const locale: Locale = pref === "auto" ? fromAcceptLanguage(getRequestHeader("accept-language")) : pref
  return { pref, locale, screen: parseScreen(getCookie(SCREEN_COOKIE)) }
})

/* ------------------------------------------------------------------ */
/* strings                                                             */
/* ------------------------------------------------------------------ */

const en = {
  htmlLang: "en",
  langMenu: "Language",
  langNames: { auto: "Auto", en: "English", zh: "中文" } as Record<LangPref, string>,
  langShort: { en: "EN", zh: "中" } as Record<Locale, string>,

  menu: {
    closeWindow: "Close Window",
    shortcuts: "Keyboard Shortcuts…",
    about: "About EgoistOS…",
    reset: "Reset Desktop",
    empty: "Empty Bugs…",
    restart: "Restart…",
    go: "Go",
  },
  nav: {
    "/about": "About",
    "/": "Writing",
    "/uses": "Uses",
    "/gallery": "Gallery",
    "/donate": "Donate",
    "/rss.xml": "RSS",
  } as Record<string, string>,
  clockTitle: "EGOIST's local time (UTC+8). Click for the clock",
  clock: {
    open: "Open the clock",
    egoist: "EGOIST's time",
    yours: "Your time",
    same: "Same time as you",
    ahead: (h: string) => `${h} ahead of you`,
    behind: (h: string) => `${h} behind you`,
    hours: (n: number) => `${n}h`,
    asleep: "Probably asleep 💤",
    awake: "Probably coding",
  },
  /** before, the repo, after: the repo is a link */
  pushed: (repo: string, ago: string): readonly [string, string, string] => ["pushed to ", repo, ` ${ago}`],
  ago: (n: number, unit: "m" | "h" | "d") => `${n}${unit} ago`,

  desktop: "Desktop",
  dock: "Dock",
  icons: {
    welcome: "Welcome.txt",
    writing: "Writing",
    gallery: "Gallery",
    uses: "Uses.txt",
    "post:about": "About.txt",
    donate: "Donate",
  } as Record<string, string>,
  appInfoLabel: (name: string) => `${name} info`,
  show: (title: string) => `Show ${title}`,
  bugs: "Bugs (∞)",

  close: (title: string) => `Close ${title}`,
  zoom: (title: string) => `Zoom ${title}`,
  minimize: (title: string) => `Minimize ${title}`,
  resize: "Resize window",

  titles: {
    welcome: "Welcome.txt",
    writing: (n: number) => `Writing — ${n} items`,
    alert: "Alert",
    gallery: (n: number) => `Gallery — ${n} items`,
    uses: "Uses.txt",
    donate: "Donate",
    app: (name: string) => `${name} Info`,
    aboutOS: "About EgoistOS",
    shortcuts: "Keyboard Shortcuts",
    clock: "Clock",
    page: (title: string) => `${title}.txt`,
  },

  stats: (apps: number, posts: number, images: number) => `${apps} apps · ${posts} posts · ${images} images`,
  flying: "低空飞行中…",

  welcome: {
    kicker: "C:\\> hello, internet — it's",
    tagline: ["I'm invented by a ", "thing inventor", " to invent things using ", "thing inventor", "."],
  },
  me: { open: "Open the gallery", alt: "EGOIST in sunglasses on a yellow background", caption: "that's me" },

  writing: {
    label: "Posts",
    cols: ["Name", "Lang", "Date"],
    lang: (zh: boolean): string => (zh ? "ZH" : "EN"),
    hint: "Double-click to read",
    selected: (title: string) => `“${title}”: double-click or Enter to read`,
  },

  post: {
    kind: (page: boolean): string => (page ? "Page" : "Post"),
    minutes: (n: number) => `${n} min read`,
  },

  uses: {
    title: "Uses",
    note: "",
    status: ["A living document", "Last updated 2026/11/08"],
  },

  donate: {
    title: "Donate",
    intro: ["I’m truly grateful to all the wonderful humans and companies supporting my open source work on ", "."],
    other: "Other",
    tier: (n: number) => `$${n} / month`,
    empty: "The sponsor list is taking a nap. Try again later.",
    thanks: "Thank you ♥",
  },

  gallery: {
    intro: ["Every image I made for ", "my character", " and other stuff."],
    items: (n: string) => `${n} items`,
    hint: "Click to view · ← → to browse",
    open: (i: number, n: number, alt: string) => `Open image ${i} of ${n}: ${alt}`,
    viewer: "Image viewer",
    close: "Close",
    prev: "Previous image",
    next: "Next image",
  },

  app: { kind: "Application", where: "Where:", label: "Label:", close: "Close", launch: "Launch ↗" },

  aboutOS: {
    version: "Version 10 “Low Altitude”",
    memory: "Built-in memory",
    runningOn: "Running on",
    unused: "Largest unused block",
    freeTime: "Free time, 0 KB",
    usage: ["Side projects", "Anime & manga", "Talking to coding agents", "Sleep"],
    foot: "Built with too much free time.",
  },

  shortcuts: {
    groups: {
      windows: "Windows",
      desktop: "Desktop icons",
      writing: "Writing",
      viewer: "Image viewer",
      dock: "Dock",
    },
    close: "Close the front window",
    help: "Show this list",
    shade: "Roll a window up or down",
    doubleClickTitle: "Double-click title bar",
    open: "Open the selected icon",
    moveIcons: "Move between icons",
    selectAll: "Select all icons",
    nudge: "Nudge the selected icons",
    nudgeMore: "Nudge them further",
    cancelDrag: "Cancel a drag",
    movePosts: "Move through posts",
    readPost: "Read the selected post",
    browse: "Previous or next image",
    closeViewer: "Close the viewer",
    moveDock: "Move along the dock",
    footer: "Press ? anywhere to see this again.",
  },

  trash: { count: "∞ items", status: "cannot be emptied" },
  emptyBugs: {
    title: "The Bugs can't be emptied.",
    text: "There will always be more bugs. That's job security.",
    ok: "OK",
  },
  missing: {
    title: "File not found.",
    text: (path: string) => `“${path}” isn't on this disk. It may have been moved, or it never existed.`,
    ok: "OK",
  },
  confirmEmpty: {
    title: "Empty the Bugs?",
    description: "This permanently removes ∞ items. You can't undo this.",
    confirmLabel: "Empty Bugs",
    cancelLabel: "Cancel",
  },
  confirmRestart: {
    title: "Restart EgoistOS?",
    description: "Unfinished side projects will stay unfinished.",
    confirmLabel: "Restart",
    cancelLabel: "Cancel",
  },
}

export type Dict = typeof en

const zh: Dict = {
  htmlLang: "zh-CN",
  langMenu: "语言",
  langNames: { auto: "自动", en: "English", zh: "中文" },
  langShort: { en: "EN", zh: "中" },

  menu: {
    closeWindow: "关闭窗口",
    shortcuts: "键盘快捷键…",
    about: "关于 EgoistOS…",
    reset: "重置桌面",
    empty: "清空 Bug…",
    restart: "重新启动…",
    go: "前往",
  },
  nav: {
    "/about": "关于",
    "/": "文章",
    "/uses": "装备",
    "/gallery": "相册",
    "/donate": "赞助",
    "/rss.xml": "RSS",
  },
  clockTitle: "EGOIST 的本地时间（UTC+8），点击打开时钟",
  clock: {
    open: "打开时钟",
    egoist: "EGOIST 的时间",
    yours: "你的时间",
    same: "和你同一时区",
    ahead: (h) => `比你快 ${h}`,
    behind: (h) => `比你慢 ${h}`,
    hours: (n) => `${n} 小时`,
    asleep: "大概在睡觉 💤",
    awake: "大概在写代码",
  },
  pushed: (repo, ago) => [`${ago}推送到 `, repo, ""],
  ago: (n, unit) => `${n} ${{ m: "分钟", h: "小时", d: "天" }[unit]}前`,

  desktop: "桌面",
  dock: "程序坞",
  icons: {
    welcome: "欢迎.txt",
    writing: "文章",
    gallery: "相册",
    uses: "装备.txt",
    "post:about": "关于.txt",
    donate: "赞助",
  },
  appInfoLabel: (name) => `${name} 简介`,
  show: (title) => `显示“${title}”`,
  bugs: "Bug (∞)",

  close: (title) => `关闭“${title}”`,
  zoom: (title) => `缩放“${title}”`,
  minimize: (title) => `最小化“${title}”`,
  resize: "调整窗口大小",

  titles: {
    welcome: "欢迎.txt",
    writing: (n) => `文章 — ${n} 项`,
    alert: "提示",
    gallery: (n) => `相册 — ${n} 项`,
    uses: "装备.txt",
    donate: "赞助",
    app: (name) => `${name} 简介`,
    aboutOS: "关于 EgoistOS",
    shortcuts: "键盘快捷键",
    clock: "时钟",
    page: (title) => `${title}.txt`,
  },

  stats: (apps, posts, images) => `${apps} 个应用 · ${posts} 篇文章 · ${images} 张图片`,
  flying: "低空飞行中…",

  welcome: {
    kicker: "C:\\> 你好，互联网 — 我是",
    // keeps the English tongue-twister: "thing inventor" is literally a thing
    // that invents things, and the narrator ends up being one too
    tagline: ["我是被", "发明东西的东西", "发明出来、用", "发明东西的东西", "来发明东西的东西。"],
  },
  me: { open: "打开相册", alt: "戴着墨镜的 EGOIST，黄色背景", caption: "这是我" },

  writing: {
    label: "文章",
    cols: ["名称", "语言", "日期"],
    lang: (zh) => (zh ? "中文" : "英文"),
    hint: "双击阅读",
    selected: (title) => `“${title}”：双击或按回车阅读`,
  },

  post: {
    kind: (page) => (page ? "页面" : "文章"),
    minutes: (n) => `约 ${n} 分钟读完`,
  },

  uses: {
    title: "装备",
    note: "下面的清单只有英文版。",
    status: ["持续更新的文档", "最后更新于 2026/11/08"],
  },

  donate: {
    title: "赞助",
    intro: ["衷心感谢所有通过 ", " 支持我开源工作的朋友和公司。"],
    other: "其他",
    tier: (n) => `$${n} / 月`,
    empty: "赞助者名单在打盹，稍后再来看看。",
    thanks: "谢谢 ♥",
  },

  gallery: {
    intro: ["我为", "我的角色", "和其他东西画的所有图。"],
    items: (n) => `${n} 项`,
    hint: "点击查看 · ← → 翻页",
    open: (i, n, alt) => `打开第 ${i} 张，共 ${n} 张：${alt}`,
    viewer: "图片查看器",
    close: "关闭",
    prev: "上一张",
    next: "下一张",
  },

  app: { kind: "应用程序", where: "位置：", label: "标签：", close: "关闭", launch: "启动 ↗" },

  aboutOS: {
    version: "版本 10「低空飞行」",
    memory: "内置内存",
    runningOn: "运行于",
    unused: "最大未用块",
    freeTime: "空闲时间，0 KB",
    usage: ["业余项目", "动画和漫画", "和编程 agent 聊天", "睡觉"],
    foot: "用太多的空闲时间做成。",
  },

  shortcuts: {
    groups: {
      windows: "窗口",
      desktop: "桌面图标",
      writing: "文章",
      viewer: "图片查看器",
      dock: "程序坞",
    },
    close: "关闭最前面的窗口",
    help: "显示这个列表",
    shade: "收起或展开窗口",
    doubleClickTitle: "双击标题栏",
    open: "打开选中的图标",
    moveIcons: "在图标之间移动",
    selectAll: "选中所有图标",
    nudge: "微移选中的图标",
    nudgeMore: "移得更远",
    cancelDrag: "取消拖动",
    movePosts: "在文章之间移动",
    readPost: "阅读选中的文章",
    browse: "上一张或下一张",
    closeViewer: "关闭查看器",
    moveDock: "在程序坞里移动",
    footer: "随时按 ? 再次查看。",
  },

  trash: { count: "∞ 项", status: "无法清空" },
  emptyBugs: {
    title: "Bug 无法清空。",
    text: "Bug 永远修不完，这就是饭碗。",
    ok: "好",
  },
  missing: {
    title: "找不到文件。",
    text: (path) => `磁盘上没有“${path}”。它可能被移走了，也可能从未存在过。`,
    ok: "好",
  },
  confirmEmpty: {
    title: "清空 Bug？",
    description: "这会永久删除 ∞ 项，且无法撤销。",
    confirmLabel: "清空",
    cancelLabel: "取消",
  },
  confirmRestart: {
    title: "重新启动 EgoistOS？",
    description: "没做完的业余项目，重启之后还是没做完。",
    confirmLabel: "重新启动",
    cancelLabel: "取消",
  },
}

const dicts: Record<Locale, Dict> = { en, zh }

/* ------------------------------------------------------------------ */
/* context                                                             */
/* ------------------------------------------------------------------ */

export function createI18n(initial: { pref: LangPref; locale: Locale }) {
  const [pref, setPrefSignal] = createSignal<LangPref>(initial.pref)
  const [locale, setLocale] = createSignal<Locale>(initial.locale)

  const dates = {
    en: {
      short: new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", timeZone: "UTC" }),
      long: new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" }),
      clock: new Intl.DateTimeFormat("en-US", {
        timeZone: "Asia/Shanghai",
        weekday: "short",
        hour: "2-digit",
        minute: "2-digit",
        hourCycle: "h23",
      }),
    },
    zh: {
      short: new Intl.DateTimeFormat("zh-CN", { month: "long", day: "numeric", timeZone: "UTC" }),
      long: new Intl.DateTimeFormat("zh-CN", { year: "numeric", month: "long", day: "numeric", timeZone: "UTC" }),
      clock: new Intl.DateTimeFormat("zh-CN", {
        timeZone: "Asia/Shanghai",
        weekday: "short",
        hour: "2-digit",
        minute: "2-digit",
        hourCycle: "h23",
      }),
    },
  }

  return {
    pref,
    locale,
    t: () => dicts[locale()],
    date: (iso: string, style: "short" | "long" = "short") => dates[locale()][style].format(new Date(iso)),
    clock: (d: Date) => dates[locale()].clock.format(d).replace(",", ""),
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

export type I18n = ReturnType<typeof createI18n>
const I18nContext = createContext<I18n>()
export const I18nProvider = I18nContext
export const useI18n = () => useContext(I18nContext)
export const htmlLangOf = (locale: Locale) => dicts[locale].htmlLang
