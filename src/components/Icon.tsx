/** the few Lucide icons the site uses, inline so they need no icon font */
const paths = {
  "arrow-up-right": ["M7 7h10v10", "M7 17 17 7"],
  "arrow-right": ["M5 12h14", "m12 5 7 7-7 7"],
  "arrow-left": ["m12 19-7-7 7-7", "M19 12H5"],
  x: ["M18 6 6 18", "m6 6 12 12"],
  globe: ["M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0", "M12 2a14.5 14.5 0 0 0 0 20 14.5 14.5 0 0 0 0-20", "M2 12h20"],
} as const

export function Icon(props: { name: keyof typeof paths; class?: string }) {
  return (
    <svg
      class={props.class}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      stroke-width="2"
      stroke-linecap="round"
      stroke-linejoin="round"
      aria-hidden="true"
    >
      {paths[props.name].map((d) => (
        <path d={d} />
      ))}
    </svg>
  )
}
