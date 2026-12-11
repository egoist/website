const token = process.env.GITHUB_TOKEN

if (!token) {
  throw new Error("missing GITHUB_TOKEN in env")
}

type SponsorEntity = {
  login: string
  name?: string
  avatarUrl: string
  bio?: string
  description?: string
}

type Node = {
  tier: {
    monthlyPriceInDollars: number
  } | null
  sponsorEntity: SponsorEntity | null
}

const fetchSponsors = async () => {
  const data = await fetch(`https://api.github.com/graphql`, {
    headers: {
      Authorization: `bearer ${token}`,
    },
    method: "POST",
    body: JSON.stringify({
      query: `query { 
          viewer { 
            sponsorshipsAsMaintainer (first: 100) {
              nodes {
                tier {
                  monthlyPriceInDollars
                }
                sponsorEntity {
                  ... on User {
                    login
                    avatarUrl
                    bio
                  }
                  ... on Organization {
                    login
                    avatarUrl
                    description
                  }
                }
              }
            }
          }
        }`,
    }),
  })
    .then((res) => res.json())
    .then((res) => {
      if (res.errors) {
        throw new Error(`GitHub API error: ${JSON.stringify(res.errors)}`)
      }
      return res.data.viewer.sponsorshipsAsMaintainer.nodes as Node[]
    })
  return data
}

export const getSponsors = async () => {
  const sponsorships = token ? await fetchSponsors() : []
  // `tier` can be null (e.g. custom or retired tiers), group those separately
  const groups = new Map<number | null, SponsorEntity[]>()
  for (const item of sponsorships) {
    if (!item.sponsorEntity) continue
    const tier = item.tier?.monthlyPriceInDollars ?? null
    const list = groups.get(tier) ?? []
    list.push(item.sponsorEntity)
    groups.set(tier, list)
  }

  return [...groups.entries()]
    .sort(([a], [b]) => (b ?? -1) - (a ?? -1))
    .map(([tier, sponsors]) => ({ tier, sponsors }))
}
