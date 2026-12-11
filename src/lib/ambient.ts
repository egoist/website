/**
 * The page-wide wash that takes on the color of whatever you're hovering: a
 * project card, a gallery tile. The `.ambient` layer lives at the top of the
 * page, so no transformed ancestor can trap it.
 */
let leaveTimer: ReturnType<typeof setTimeout> | undefined

export function light(color: string) {
  clearTimeout(leaveTimer)
  document.documentElement.style.setProperty("--ambient", color)
  document.documentElement.dataset.ambient = ""
}

/** a small delay, so moving between cards glides instead of flickering off */
export function dim(delay = 120, unless?: () => boolean) {
  clearTimeout(leaveTimer)
  leaveTimer = setTimeout(() => {
    if (!unless?.()) delete document.documentElement.dataset.ambient
  }, delay)
}

export function clear() {
  clearTimeout(leaveTimer)
  delete document.documentElement.dataset.ambient
}
