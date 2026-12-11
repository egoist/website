import type { ImageMetadata } from "astro"
import pulseIcon from "~/assets/projects/pulse.png"
import lorcaIcon from "~/assets/projects/lorca.png"
import mygoIcon from "~/assets/projects/mygo-icon.svg"
import mygoCloudMusicIcon from "~/assets/projects/mygo-cloudmusic.svg"
import keroIcon from "~/assets/projects/kero.png"
import screenflareIcon from "~/assets/projects/screenflare.png"
import downbitIcon from "~/assets/projects/downbit.png"

export type Project = {
  /** stable id, used for the desktop icon and its info window */
  id: string
  name: string
  url: string
  desc: string
  icon: ImageMetadata
  accent: string
}

export const projects: Project[] = [
  {
    id: "downbit",
    name: "Downbit",
    url: "https://downbit.app",
    desc: "Download video and audio from the web",
    icon: downbitIcon,
    accent: "#de5e3e",
  },
  {
    id: "mygo-cloudmusic",
    name: "MyGo 云音乐",
    url: "https://music.egoist.dev/",
    desc: "原生的网易云音乐桌面客户端",
    icon: mygoCloudMusicIcon,
    accent: "#e3122c",
  },
  {
    id: "screenflare",
    name: "Screenflare",
    url: "https://screenflare.app",
    desc: "Screen recordings people want to watch",
    icon: screenflareIcon,
    accent: "#f7841e",
  },
  {
    id: "kero",
    name: "Kero",
    url: "https://kero.sh",
    desc: "A terminal for coding agents",
    icon: keroIcon,
    accent: "#a3d65c",
  },
  {
    id: "lorca",
    name: "Lorca",
    url: "https://lorca.app",
    desc: "AI teammates that run on your own computer",
    icon: lorcaIcon,
    accent: "#6d5cff",
  },
  {
    id: "pulse",
    name: "Pulse",
    url: "https://pulse.egoist.dev",
    desc: "Everything your computer is doing, live",
    icon: pulseIcon,
    accent: "#34d058",
  },
  {
    id: "mygo",
    name: "MyGo",
    url: "https://mygo.egoist.dev",
    desc: "Desktop apps in pure Go, native UI or web",
    icon: mygoIcon,
    accent: "#fe8798",
  },
]
