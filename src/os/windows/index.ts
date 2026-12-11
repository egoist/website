import type { WinKind } from "../types"
import type { View } from "../chrome"
import { Clock } from "./clock"
import { Gallery } from "./gallery"
import { Me, Welcome, Writing } from "./home"
import { Donate, PostView, Uses } from "./pages"
import { AboutOS, AppInfo, EmptyBugs, Missing, Shortcuts, Trash } from "./system"

export const windowViews: Record<WinKind, View> = {
  welcome: Welcome,
  me: Me,
  writing: Writing,
  post: PostView,
  gallery: Gallery,
  uses: Uses,
  donate: Donate,
  app: AppInfo,
  "about-os": AboutOS,
  trash: Trash,
  "empty-bugs": EmptyBugs,
  missing: Missing,
  shortcuts: Shortcuts,
  clock: Clock,
}
