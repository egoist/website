import { createServerFn } from "@tanstack/solid-start"
import { env } from "cloudflare:workers"

type SponsorEntity = {
  login: string
  name?: string
  avatarUrl: string
  bio?: string
  description?: string
}

type Node = {
  tier: { monthlyPriceInDollars: number } | null
  sponsorEntity: SponsorEntity | null
}

export type SponsorGroup = { tier: number | null; sponsors: SponsorEntity[] }

const QUERY = `query {
  viewer {
    sponsorshipsAsMaintainer(first: 100) {
      nodes {
        tier { monthlyPriceInDollars }
        sponsorEntity {
          ... on User { login name avatarUrl bio }
          ... on Organization { login name avatarUrl description }
        }
      }
    }
  }
}`

// sponsors change rarely: keep one answer per isolate for a while
const TTL = 30 * 60 * 1000
let cached: { at: number; groups: SponsorGroup[] } | null = null

async function fetchSponsors(token: string): Promise<Node[]> {
  const res = await fetch("https://api.github.com/graphql", {
    method: "POST",
    headers: { authorization: `bearer ${token}`, "user-agent": "egoist.dev" },
    body: JSON.stringify({ query: QUERY }),
  })
  const json = (await res.json()) as any
  if (json.errors) throw new Error(`GitHub API error: ${JSON.stringify(json.errors)}`)
  return json.data.viewer.sponsorshipsAsMaintainer.nodes
}

export const getSponsors = createServerFn().handler(async () => {
  if (cached && Date.now() - cached.at < TTL) return cached.groups
  const token = (env as { GITHUB_TOKEN?: string }).GITHUB_TOKEN
  // without a token (local dev) the window still opens, just without the list
  if (!token) return [] as SponsorGroup[]

  const groups = new Map<number | null, SponsorEntity[]>()
  for (const item of await fetchSponsors(token)) {
    if (!item.sponsorEntity) continue
    const tier = item.tier?.monthlyPriceInDollars ?? null
    groups.set(tier, [...(groups.get(tier) ?? []), item.sponsorEntity])
  }
  const sorted = [...groups.entries()]
    .sort(([a], [b]) => (b ?? -1) - (a ?? -1))
    .map(([tier, sponsors]) => ({ tier, sponsors }))
  cached = { at: Date.now(), groups: sorted }
  return sorted
})
