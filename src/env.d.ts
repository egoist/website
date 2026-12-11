/// <reference types="vite/client" />

// The Worker's bindings. `wrangler types` writes the full runtime types to
// worker-configuration.d.ts, but those redefine DOM globals like Element, so
// the client program only declares what it reads.
declare module "cloudflare:workers" {
  export const env: {
    /** a GitHub token with read:user, for the Donate window's sponsor list */
    GITHUB_TOKEN?: string
  }
}
