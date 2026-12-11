/** 16×16 pixel-art glyphs, drawn with crisp edges */
export type GlyphName = "folder" | "doc" | "txt" | "gift" | "trash" | "alert" | "star"

const paths: Record<GlyphName, [cls: string, d: string][]> = {
  folder: [
    ["g-ink", "M1 3h5v1h8v1h1v8h-1v1H2v-1H1z"],
    ["g-paper", "M2 5h12v8H2z"],
    ["g-accent", "M2 6h12v1H2z"],
    ["g-ink", "M2 4h4v1H2z"],
  ],
  doc: [
    ["g-ink", "M3 1h7l3 3v11H3z"],
    ["g-paper", "M4 2h5v3h3v9H4z"],
  ],
  txt: [
    ["g-ink", "M3 1h7l3 3v11H3z"],
    ["g-paper", "M4 2h5v3h3v9H4z"],
    ["g-ink", "M5 7h6v1H5zM5 9h6v1H5zM5 11h4v1H5z"],
  ],
  gift: [
    ["g-ink", "M2 5h12v9H2z"],
    ["g-accent", "M3 6h10v7H3z"],
    ["g-ink", "M7 3h2v3H7zM5 2h2v1H5zM9 2h2v1H9zM7 6h2v7H7z"],
  ],
  trash: [
    ["g-ink", "M2 3h12v2H2zM6 1h4v2H6zM3 5h10v10H3z"],
    ["g-paper", "M4 5h8v9H4z"],
    ["g-ink", "M6 7h1v6H6zM9 7h1v6H9z"],
  ],
  alert: [
    ["g-ink", "M7 1h2v2h1v3h1v3h1v3h1v3H3v-3h1V9h1V6h1V3h1z"],
    ["g-accent", "M7 4h2v2h1v3h1v3h1v2H4v-2h1V9h1V6h1z"],
    ["g-ink", "M7 6h2v4H7zM7 11h2v2H7z"],
  ],
  star: [
    [
      "g-ink",
      "M7 1h2v4h1V3h2v2h-1v1h-1v1h4v2h-4v1h1v1h1v2h-2v-2h-1v4H7v-4H6v2H4v-2h1v-1h1V9H2V7h4V6H5V5H4V3h2v2h1z",
    ],
  ],
}

export function Glyph(props: { name: GlyphName; class?: string }) {
  return (
    <svg
      class={["glyph", props.class]}
      viewBox="0 0 16 16"
      shape-rendering="crispEdges"
      aria-hidden="true"
    >
      {paths[props.name].map(([cls, d]) => (
        <path class={cls} d={d} />
      ))}
    </svg>
  )
}
