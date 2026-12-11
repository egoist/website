import { Toolbar, ToolbarButton, ToolbarSeparator } from "@ui-sdk/solid/toolbar"
import {
  createTooltipController,
  Tooltip,
  TooltipArrow,
  TooltipContent,
  TooltipTrigger,
} from "@ui-sdk/solid/tooltip"
import type { JSX } from "@solidjs/web"
import { For } from "solid-js"
import { projects } from "~/lib/projects"
import { Glyph } from "./Glyph"
import { useI18n } from "./i18n"
import { winTitle } from "./titles"
import { useWM } from "./wm"
import { appSpec } from "./windows/system"

/** windows of these kinds show in the dock while they're open; any window
    shows there while it's minimized */
const DOCUMENTS = new Set(["post", "gallery", "uses", "donate"])
const FOLDERS = new Set(["gallery", "writing"])

export function Dock() {
  const wm = useWM()
  const i18n = useI18n()
  const running = (id: string) => wm.store.wins.some((w) => w.id === id)
  const documents = () => wm.store.wins.filter((w) => w.minimized || DOCUMENTS.has(w.kind))
  // one label for the whole dock that slides from icon to icon, like macOS
  const tip = createTooltipController<string>()

  return (
    <div class="dock-wrap">
      <Toolbar class="dock" aria-label={i18n.t().dock} loop>
        <For each={projects}>
          {(p) => (
            <DockItem
              tip={tip}
              label={p.name}
              aria-label={i18n.t().appInfoLabel(p.name)}
              running={running(`app:${p.id}`)}
              onClick={(e) => wm.openLocal(appSpec(p), e.currentTarget as Element)}
            >
              <img src={p.icon} alt="" width="44" height="44" class="dock-app" draggable={false} />
            </DockItem>
          )}
        </For>

        <ToolbarSeparator class="dock-sep" />

        <For each={documents()}>
          {(win) => (
            <DockItem
              tip={tip}
              label={winTitle(win, i18n.t())}
              aria-label={i18n.t().show(winTitle(win, i18n.t()))}
              running={!win.minimized}
              minimized={win.minimized}
              win={win.id}
              active={wm.store.active === win.id}
              onClick={() => wm.focus(win.id, { reveal: true })}
            >
              {win.kind === "app" ? (
                <img
                  src={projects.find((p) => p.id === win.data)?.icon}
                  alt=""
                  width="44"
                  height="44"
                  class="dock-app"
                  draggable={false}
                />
              ) : (
                <Glyph name={FOLDERS.has(win.kind) ? "folder" : "txt"} class="dock-glyph" />
              )}
            </DockItem>
          )}
        </For>

        <DockItem
          tip={tip}
          label={i18n.t().bugs}
          aria-label={i18n.t().bugs}
          icon="trash"
          running={running("trash")}
          onClick={(e) =>
            wm.openLocal({ id: "trash", kind: "trash", title: "Bugs (∞)", width: 420 }, e.currentTarget as Element)
          }
        >
          <Glyph name="trash" class="dock-glyph" />
        </DockItem>
      </Toolbar>

      {/* opens at once, and stays in the browser's top layer above everything */}
      <Tooltip controller={tip} delay={0} closeDelay={0}>
        <TooltipContent<string> class="dock-tip" side="top" sideOffset={14} collisionPadding={8}>
          {(state) => (
            <>
              {state.payload ?? ""}
              <TooltipArrow class="dock-tip-arrow" />
            </>
          )}
        </TooltipContent>
      </Tooltip>
    </div>
  )
}

/** a dock button that also triggers the shared label */
function DockItem(props: {
  tip: ReturnType<typeof createTooltipController<string>>
  label: string
  "aria-label": string
  running?: boolean
  active?: boolean
  /** in the dock because it's minimized */
  minimized?: boolean
  /** the window this item stands for, so restoring can grow out of it */
  win?: string
  icon?: string
  onClick: (e: MouseEvent) => void
  children: JSX.Element
}) {
  return (
    <TooltipTrigger
      controller={props.tip}
      payload={props.label}
      aria-label={props["aria-label"]}
      // handlers given here merge with the trigger's own, so it still opens
      onClick={props.onClick}
      render={(trigger) => (
        <ToolbarButton
          {...trigger}
          class="dock-item"
          data-icon={props.icon}
          data-running={props.running ? "" : undefined}
          data-active={props.active ? "" : undefined}
          data-minimized={props.minimized ? "" : undefined}
          data-dock-win={props.win}
        >
          {props.children}
        </ToolbarButton>
      )}
    />
  )
}
