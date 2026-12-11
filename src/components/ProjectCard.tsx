import { useI18n } from "~/lib/i18n"
import type { Project } from "~/lib/projects"
import { dim, light } from "~/lib/ambient"
import { Icon } from "./Icon"

/** a project, lit in its own color where the cursor is */
export function ProjectCard(props: { project: Project }) {
  const i18n = useI18n()
  const p = () => props.project
  return (
    <a
      href={p().url}
      target="_blank"
      rel="noopener"
      style={{ "--accent": p().accent }}
      class="project-card group relative isolate flex items-center gap-3.5 overflow-hidden rounded-xl border border-line bg-card/60 p-3.5 transition duration-500 ease-out hover:-translate-y-0.5 hover:bg-card sm:flex-col sm:items-start sm:gap-4 sm:p-4"
      onPointerMove={(e) => {
        const card = e.currentTarget as HTMLElement
        const rect = card.getBoundingClientRect()
        card.style.setProperty("--x", `${e.clientX - rect.left}px`)
        card.style.setProperty("--y", `${e.clientY - rect.top}px`)
      }}
      onPointerEnter={(e) => {
        if (e.pointerType === "mouse") light(p().accent)
      }}
      onPointerLeave={() => dim()}
      onFocus={() => light(p().accent)}
      onBlur={() => dim()}
    >
      <img src={p().icon} alt="" width="40" height="40" class="project-icon size-10 shrink-0 rounded-[9px]" />
      <span class="min-w-0">
        <span class="block text-[15px] font-medium leading-5">{p().name}</span>
        <span class="mt-0.5 block text-[13px] leading-[1.45] text-muted text-pretty transition-colors duration-500 group-hover:text-fg/70 sm:mt-1">
          {i18n.locale() === "zh" ? p().descZh : p().desc}
        </span>
      </span>
      <Icon
        name="arrow-up-right"
        class="absolute right-3.5 top-3.5 size-4 -translate-x-1 translate-y-1 text-faint opacity-0 transition duration-500 ease-out group-hover:translate-x-0 group-hover:translate-y-0 group-hover:text-muted group-hover:opacity-100"
      />
    </a>
  )
}
