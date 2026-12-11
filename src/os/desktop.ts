/**
 * The desktop as a ui-sdk primitive: windows you move by the title bar and
 * resize from the grow box (createResize), and icons you can select with a
 * click, Shift-click or a rubber band (createSelection + createLasso), drag
 * around together (createMove) and walk with the arrow keys (createRovingFocus
 * + spatialMove).
 *
 * Which windows are open, their stacking and their content live in the window
 * manager (./wm.tsx). This primitive only owns geometry and selection.
 */
import {
  createChange,
  createLasso,
  createMove,
  createResize,
  createRovingFocus,
  createSelection,
  css,
  definePrimitive,
  live,
  spatialMove,
  type LassoDraft,
  type MoveDraft,
  type MovePoint,
  type ResizeBox,
  type ResizeDraft,
} from "@ui-sdk/core"

export type Box = ResizeBox
export type Point = MovePoint

export type DesktopOptions = {
  /**
   * A person moved or resized windows: just the ones they touched. (Not named
   * onBoxesChange: ui-sdk's change("boxes") calls that option itself, with
   * every box.)
   */
  onArrangeWindows?: (boxes: Record<string, Box>) => void
  /** a person moved icons */
  onArrangeIcons?: (positions: Record<string, Point>) => void
  /** an icon was double-clicked, tapped or opened with Enter */
  onOpen?: (key: string, el: HTMLElement) => void
  /** names for screen readers */
  labelOf?: (key: string) => string | undefined
  /** whether drags are off, as on phones where windows stack */
  stacked?: boolean
  /** where windows and icons start, so server and client render the same */
  initialBoxes?: Record<string, Box>
  initialPositions?: Record<string, Point>
}

type DesktopState = {
  boxes: Record<string, Box>
  resizing: ResizeDraft | null
  positions: Record<string, Point>
  moving: MoveDraft | null
  selected: string[]
  lasso: LassoDraft | null
  focused: string | null
}

export const MIN_WINDOW = { width: 260, height: 120 }

const windowEl = (el: HTMLElement | null | undefined) =>
  el?.closest<HTMLElement>('[data-slot="desktop-window"]') ?? null

export const desktop = definePrimitive({
  name: "desktop",
  options: {
    onArrangeWindows: "callback",
    onArrangeIcons: "callback",
    onOpen: "callback",
    labelOf: "value",
    stacked: "boolean",
    initialBoxes: "value",
    initialPositions: "value",
  },
  live: ["resizing", "moving", "lasso"],
  state: (options: DesktopOptions): DesktopState => ({
    boxes: options.initialBoxes ?? {},
    resizing: null,
    positions: options.initialPositions ?? {},
    moving: null,
    selected: [],
    lasso: null,
    focused: null,
  }),
  api: (context) => {
    const change = createChange(context)
    const label = (key: string) => context.options().labelOf?.(key)

    const roving = createRovingFocus<DesktopState, { value: string }>(context, {
      slot: "icon",
      key: "focused",
      move: spatialMove(),
    })

    const selection = createSelection(context, {
      key: "selected",
      set: (value, details) => change("selected", value, details),
      order: () => roving.items().map((item) => item.key),
      multiple: () => true,
    })

    const lasso = createLasso<DesktopState>(context, {
      slot: "icon",
      draft: "lasso",
      selected: () => context.store.get().selected,
      set: (keys, details) => change("selected", keys, details),
      message: (count) => `${count} ${count === 1 ? "icon" : "icons"} selected`,
    })

    const move = createMove(context, {
      key: "positions",
      draft: "moving",
      set: (value, details) => {
        const ok = change("positions", value, details)
        if (ok) context.options().onArrangeIcons?.(value)
        return ok
      },
      // drag one selected icon and the rest of the selection comes along
      group: (key) => {
        const { selected } = context.store.get()
        return selected.includes(key) ? selected : [key]
      },
      disabled: () => Boolean(context.options().stacked),
      label,
    })

    const resize = createResize(context, {
      boxes: (state) => state.boxes,
      draft: "resizing",
      set: (value, details) => {
        const before = context.store.get().boxes
        const ok = change("boxes", value, details)
        // code moving windows (zoom, layout) isn't a person arranging them
        if (ok && details.reason !== "imperative") {
          // a drop rounds every box to whole pixels, so a sub-pixel
          // difference isn't a window someone moved
          const moved = (a: number, b: number) => Math.abs(a - b) >= 1
          const touched: Record<string, Box> = {}
          for (const [key, box] of Object.entries(value)) {
            const was = before[key]
            if (
              !was ||
              moved(was.x, box.x) ||
              moved(was.y, box.y) ||
              moved(was.width, box.width) ||
              moved(was.height, box.height)
            )
              touched[key] = box
          }
          if (Object.keys(touched).length) context.options().onArrangeWindows?.(touched)
        }
        return ok
      },
      min: () => MIN_WINDOW,
      disabled: () => Boolean(context.options().stacked),
      label,
    })

    return {
      roving,
      selection,
      lasso,
      move,
      resize,
      /** lay windows out from code: opening, closing, zooming, resetting */
      setBoxes(boxes: Record<string, Box>) {
        context.store.set({ boxes })
      },
      setPositions(positions: Record<string, Point>) {
        context.store.set({ positions })
      },
      select(keys: string[]) {
        change("selected", keys, { reason: "imperative" })
      },
      open(key: string, el: HTMLElement) {
        context.options().onOpen?.(key, el)
      },
    }
  },
  slots: (slot) => ({
    root: slot({
      attrs: () => ({}),
      on: {
        // a press on empty desktop starts a rubber band; a click clears
        pointerdown: (event, { el, api }) => {
          if (el && event.target === el) api.lasso.pointerdown(event as PointerEvent, el)
        },
        click: (event, { el, api }) => {
          if (event.target === el && !(event as MouseEvent).shiftKey) api.select([])
        },
      },
    }),

    lasso: slot({
      attrs: () => ({ "aria-hidden": "true" }),
      live: live((state, { api }) => ({ style: api.lasso.style(state) })),
    }),

    icons: slot({
      role: "listbox",
      keys: ["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Home", "End"],
      attrs: () => ({ "aria-multiselectable": "true", "aria-orientation": undefined }),
      on: {
        keydown: (event, { api }) => {
          const e = event as KeyboardEvent
          if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "a") {
            e.preventDefault()
            api.selection.toggleAll({ reason: "select-all", event: e })
          }
        },
      },
    }),

    icon: slot<{ value: string }>({
      props: { value: "string" },
      role: "option",
      focus: "roving",
      press: ({ api, key }, event) => {
        const e = event as MouseEvent | undefined
        if (e?.shiftKey || e?.metaKey || e?.ctrlKey) api.selection.toggle(key, { reason: "item-press", event: e })
        else api.select([key])
      },
      attrs: (state, part) => {
        const at = state.positions[part.key]
        return {
          "aria-selected": String(state.selected.includes(part.key)),
          "data-selected": state.selected.includes(part.key) ? "" : undefined,
          tabindex: part.api.roving.tabIndex(state, part),
          style: at
            ? css({ position: "absolute", left: `${at.x}px`, top: `${at.y}px`, "touch-action": "none" })
            : undefined,
        }
      },
      live: live((state, { api, key }) => ({
        "data-dragging": api.move.dragging(state, key) ? "" : undefined,
        "data-lassoed": api.lasso.touches(state, key) ? "" : undefined,
        style: api.move.style(state, key),
      })),
      on: {
        pointerdown: (event, { el, api, key, store }) => {
          const e = event as PointerEvent
          if (e.button !== 0 || e.pointerType !== "mouse") return
          // keep a selection that already holds this icon, so it drags as a group
          if (!store.get().selected.includes(key) && !e.shiftKey && !e.metaKey && !e.ctrlKey)
            api.select([key])
          api.move.pointerdown(e, key, el!)
        },
        dblclick: (_event, { el, api, key }) => api.open(key, el!),
        keydown: (event, { el, api, key }) => {
          const e = event as KeyboardEvent
          if (e.key === "Enter") {
            e.preventDefault()
            return api.open(key, el!)
          }
          api.move.keydown(e, key) || api.roving.keydown(e, el!)
        },
      },
      bind: (el, part) => part.api.roving.bind(el, part),
    }),

    window: slot<{ value: string }>({
      props: { value: "string" },
      attrs: (state, { api, key }) => ({
        style: state.boxes[key] ? api.resize.boxStyle(state, key) : undefined,
      }),
      live: live((state, { api, key }) => ({
        "data-moving": api.resize.dragging(state, key) ? "" : undefined,
        style: api.resize.style(state, key),
      })),
    }),

    titlebar: slot<{ value: string }>({
      props: { value: "string" },
      on: {
        pointerdown: (event, { el, api, key }) => {
          const e = event as PointerEvent
          if (e.button !== 0 || (e.target as HTMLElement).closest("button, a")) return
          const win = windowEl(el)
          if (win) api.resize.pointerdown(e, key, "move", win)
        },
      },
    }),

    grow: slot<{ value: string }>({
      props: { value: "string" },
      attrs: (_state, { api }) => ({ type: "button", ...api.resize.handleAttrs("se") }),
      on: {
        pointerdown: (event, { el, api, key }) => {
          const win = windowEl(el)
          if (win) api.resize.pointerdown(event as PointerEvent, key, "se", win)
        },
        keydown: (event, { api, key }) => api.resize.keydown(event as KeyboardEvent, key, "se"),
      },
    }),
  }),
})
