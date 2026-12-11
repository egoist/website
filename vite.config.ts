import { readFileSync } from "node:fs"
import { defineConfig } from "vite"
import { cloudflare } from "@cloudflare/vite-plugin"
import { tanstackStart } from "@tanstack/solid-start/plugin/vite"
import viteSolid from "@solidjs/vite-plugin"

// ui-sdk ships Solid as JSX source. Pre-bundling would compile it as React
// JSX and split it into a second copy, so every entry point skips the
// optimizer and goes through the Solid compiler instead.
// Its core comes along, so the two never load as separate copies.
const entries = (pkg: string) =>
  Object.keys(
    JSON.parse(readFileSync(new URL(`./node_modules/${pkg}/package.json`, import.meta.url), "utf8")).exports,
  )
    .filter((key) => key !== "./package.json" && !key.includes("*"))
    .map((key) => `${pkg}${key.slice(1)}`)
const uiSdk = [...entries("@ui-sdk/solid"), ...entries("@ui-sdk/core")]

// Solid's runtime is only found once the first page renders. Discovering it
// then re-optimizes mid-request, and that request ends up with two copies of
// Solid ("Context can only be accessed under a reactive root"). Listing it up
// front puts it in the first optimize pass.
const solid = ["solid-js", "@solidjs/web"]

export default defineConfig({
  server: { port: 4329 },
  resolve: { tsconfigPaths: true },
  optimizeDeps: { include: solid, exclude: uiSdk },
  environments: {
    ssr: { optimizeDeps: { include: solid, exclude: uiSdk } },
  },
  plugins: [
    cloudflare({ viteEnvironment: { name: "ssr" } }),
    tanstackStart(),
    // solid's plugin has to come after start's
    viteSolid({ ssr: true }),
  ],
})
