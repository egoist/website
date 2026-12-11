import type { JSX } from "@solidjs/web"
import type { Element } from "solid-js"
import type { Win } from "./types"

/** the parts every window view shares */
export function Body(props: {
  class?: string
  style?: JSX.CSSProperties
  children?: JSX.Element
  ref?: (el: HTMLDivElement) => void
}) {
  return (
    <div class={["win-body", props.class]} style={props.style} ref={props.ref}>
      {props.children}
    </div>
  )
}

export function Status(props: { children?: JSX.Element }) {
  return <footer class="win-status">{props.children}</footer>
}

export type ViewProps<T = unknown> = { win: Win & { data?: T } }
export type View = (props: ViewProps<any>) => Element
