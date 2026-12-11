type ConfirmOptions = { title: string; description?: string; confirmLabel?: string; cancelLabel?: string }

let host: Promise<typeof import("./confirm-host")> | undefined

/** ask a yes/no question in an alert dialog; loads the dialog the first time */
export async function ask(options: ConfirmOptions): Promise<boolean> {
  const first = !host
  host ??= import("./confirm-host")
  const { mount, confirm } = await host
  mount()
  // give a freshly mounted host a frame to register before it's asked
  if (first) await new Promise((resolve) => requestAnimationFrame(resolve))
  return confirm(options)
}
