import { defineConfig } from "vite"
import { cloudflare } from "@cloudflare/vite-plugin"
import { tanstackStart } from "@tanstack/solid-start/plugin/vite"
import viteSolid from "@solidjs/vite-plugin"
import tailwindcss from "@tailwindcss/vite"

// Solid's runtime is only found once the first page renders. Discovering it
// then re-optimizes mid-request, and that request ends up with two copies of
// Solid ("Context can only be accessed under a reactive root"). Listing it up
// front puts it in the first optimize pass.
const solid = ["solid-js", "@solidjs/web"]

export default defineConfig({
  server: { port: 4329 },
  resolve: { tsconfigPaths: true },
  optimizeDeps: { include: solid },
  environments: {
    ssr: { optimizeDeps: { include: solid } },
  },
  plugins: [
    cloudflare({ viteEnvironment: { name: "ssr" } }),
    tanstackStart(),
    // solid's plugin has to come after start's
    viteSolid({ ssr: true }),
    tailwindcss(),
  ],
})
