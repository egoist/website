import { projects } from "~/lib/projects"
import type { Post } from "~/server/content"
import type { Dict } from "./i18n"
import type { Win } from "./types"

/** a window's title in the current language, worked out from what it shows */
export function winTitle(win: Win, t: Dict): string {
  switch (win.kind) {
    case "welcome":
      return t.titles.welcome
    case "me":
      return "me.png"
    case "writing":
      return t.titles.writing((win.data as { posts?: unknown[] } | undefined)?.posts?.length ?? 0)
    case "empty-bugs":
    case "missing":
      return t.titles.alert
    case "gallery":
      return t.titles.gallery((win.data as unknown[] | undefined)?.length ?? 0)
    case "uses":
      return t.titles.uses
    case "donate":
      return t.titles.donate
    case "app":
      return t.titles.app(projects.find((p) => p.id === win.data)?.name ?? "")
    case "about-os":
      return t.titles.aboutOS
    case "shortcuts":
      return t.titles.shortcuts
    case "clock":
      return t.titles.clock
    case "trash":
      return t.bugs
    case "post": {
      const post = win.data as Post | undefined
      if (!post?.isPage) return win.title
      return t.icons[win.id] ?? t.titles.page(post.title)
    }
  }
}
