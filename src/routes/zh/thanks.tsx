import { createFileRoute, redirect } from "@tanstack/solid-router"

// an old address
export const Route = createFileRoute("/zh/thanks")({
  beforeLoad: () => {
    throw redirect({ to: "/zh/donate", statusCode: 301 })
  },
})
