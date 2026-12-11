/** Everything a window on the desktop can be. Each kind maps to a component in ./windows. */
export type WinKind =
  | "welcome"
  | "me"
  | "writing"
  | "post"
  | "gallery"
  | "uses"
  | "donate"
  | "app"
  | "about-os"
  | "trash"
  | "empty-bugs"
  | "missing"
  | "shortcuts"
  | "clock"

export type WinSpec = {
  /** stable id: the same window never opens twice */
  id: string
  kind: WinKind
  title: string
  /** the URL this window lives at; focusing it puts this in the address bar */
  url?: string
  /** the document title while it's in front */
  docTitle?: string
  /** whatever the window's component needs, usually the route's loader data */
  data?: unknown
  /** default width for small windows; their height follows their content */
  width?: number
  resizable?: boolean
}

export type Win = WinSpec & {
  z: number
  /**
   * when it opened: its place in the stacked phone layout, which mustn't
   * change when a touch (to scroll, say) brings a window forward
   */
  seq: number
  shaded: boolean
  /** while zoomed: the box to go back to */
  restore: { x: number; y: number; width: number; height: number } | null
  /** small windows size to their content once they mount */
  measured: boolean
  /** tucked away in the dock */
  minimized: boolean
}

declare module "@tanstack/router-core" {
  interface StaticDataRouteOption {
    /** the windows a route opens on the desktop, built from its loader data */
    windows?: (loaderData: any) => WinSpec[]
  }
}
