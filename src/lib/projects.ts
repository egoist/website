
/** 144px WebPs made by scripts/build-content.ts from src/assets/projects */
const ICON = (name: string) => `/icons/${name}.webp`

export type Project = {
  /** stable id, used for the desktop icon and its info window */
  id: string
  name: string
  url: string
  desc: string
  /** the same, in Chinese */
  descZh: string
  /** URL of the app icon */
  icon: string
  accent: string
}

export const projects: Project[] = [
  {
    id: "downbit",
    name: "Downbit",
    url: "https://downbit.app",
    desc: "Download video and audio from the web",
    descZh: "从网页下载视频和音频",
    icon: ICON("downbit"),
    accent: "#de5e3e",
  },
  {
    id: "mygo-cloudmusic",
    name: "MyGo 云音乐",
    url: "https://music.egoist.dev/",
    desc: "原生的网易云音乐桌面客户端",
    descZh: "原生的网易云音乐桌面客户端",
    icon: ICON("mygo-cloudmusic"),
    accent: "#e3122c",
  },
  {
    id: "screenflare",
    name: "Screenflare",
    url: "https://screenflare.app",
    desc: "Screen recordings people want to watch",
    descZh: "让人愿意看完的录屏",
    icon: ICON("screenflare"),
    accent: "#f7841e",
  },
  {
    id: "kero",
    name: "Kero",
    url: "https://kero.sh",
    desc: "A terminal for coding agents",
    descZh: "为编程 agent 打造的终端",
    icon: ICON("kero"),
    accent: "#a3d65c",
  },
  {
    id: "lorca",
    name: "Lorca",
    url: "https://lorca.app",
    desc: "AI teammates that run on your own computer",
    descZh: "跑在你自己电脑上的 AI 队友",
    icon: ICON("lorca"),
    accent: "#6d5cff",
  },
  {
    id: "pulse",
    name: "Pulse",
    url: "https://pulse.egoist.dev",
    desc: "Everything your computer is doing, live",
    descZh: "实时看到电脑正在做的一切",
    icon: ICON("pulse"),
    accent: "#34d058",
  },
  {
    id: "mygo",
    name: "MyGo",
    url: "https://mygo.egoist.dev",
    desc: "Desktop apps in pure Go, native UI or web",
    descZh: "用纯 Go 写桌面应用，原生界面或网页界面",
    icon: ICON("mygo-icon"),
    accent: "#fe8798",
  },
]
