/**
 * The confirm dialog and the overlay host that shows it, in a chunk of their
 * own: only Empty Bugs and Restart ask anything, so nobody else downloads them.
 */
import { render } from "@solidjs/web"
import { confirm } from "@ui-sdk/solid/alert-dialog"
import { OverlayHost } from "@ui-sdk/solid/overlays"

let mounted = false

export function mount() {
  if (mounted) return
  mounted = true
  const el = document.createElement("div")
  document.body.append(el)
  render(() => <OverlayHost />, el)
}

export { confirm }
