import { createFileRoute, redirect } from "@tanstack/solid-router"

// an old address
export const Route = createFileRoute("/thanks")({
  beforeLoad: () => {
    throw redirect({ to: "/donate", statusCode: 301 })
  },
})
