/**
 * Build-time content pipeline. Runs with Bun before `vite dev` / `vite build`.
 *
 *   posts    src/content/blog/*.mdx  → src/generated/posts.json (HTML strings)
 *                                     + public/content/<slug>/* (images, videos)
 *   gallery  src/assets/gallery/*    → src/generated/gallery.json
 *                                     + public/gallery/*.webp (thumbs, full)
 *   og       one PNG per page        → public/og/*.png
 *
 * The Worker only ever serves these as static data, so nothing here needs to
 * run on Cloudflare. Outputs are cached by mtime/content so reruns are fast.
 */
import fs from "node:fs/promises"
import { existsSync, readFileSync, statSync } from "node:fs"
import path from "node:path"
import crypto from "node:crypto"
import matter from "gray-matter"
import sharp from "sharp"
import { evaluate } from "@mdx-js/mdx"
import remarkGfm from "remark-gfm"
import rehypeSlug from "rehype-slug"
import rehypeExpressiveCode from "rehype-expressive-code"
import { visit } from "unist-util-visit"
import type { Root, Element } from "hast"
import satori from "satori"
import { Resvg } from "@resvg/resvg-js"
import subsetFont from "subset-font"
import { site } from "../src/config"
import { simpleBlog } from "../og-template"

const ROOT = path.resolve(import.meta.dirname, "..")
const BLOG = path.join(ROOT, "src/content/blog")
const GALLERY = path.join(ROOT, "src/assets/gallery")
const GENERATED = path.join(ROOT, "src/generated")
const PUBLIC = path.join(ROOT, "public")

const started = performance.now()
await fs.mkdir(GENERATED, { recursive: true })

/* ------------------------------------------------------------------ */
/* a tiny JSX runtime that renders MDX straight to an HTML string      */
/* ------------------------------------------------------------------ */

class Html {
  constructor(readonly value: string) {}
}
const Fragment = Symbol("Fragment")
const VOID = new Set(["area", "base", "br", "col", "embed", "hr", "img", "input", "link", "meta", "source", "track", "wbr"])
const RAW = new Set(["script", "style"])
const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
const escAttr = (s: string) => esc(s).replace(/"/g, "&quot;")

function render(node: unknown, raw = false): string {
  if (node == null || typeof node === "boolean") return ""
  if (node instanceof Html) return node.value
  if (Array.isArray(node)) return node.map((n) => render(n, raw)).join("")
  return raw ? String(node) : esc(String(node))
}

function jsx(type: unknown, props: Record<string, any> | null): Html {
  const { children, ...rest } = props ?? {}
  if (type === Fragment) return new Html(render(children))
  if (typeof type === "function") return type(props ?? {})
  const tag = String(type)
  let attrs = ""
  for (const [key, value] of Object.entries(rest)) {
    if (value == null || value === false) continue
    const name = key === "className" ? "class" : key === "htmlFor" ? "for" : key
    if (name === "style" && typeof value === "object") {
      const css = Object.entries(value)
        .map(([p, v]) => `${p}:${v}`)
        .join(";")
      attrs += ` style="${escAttr(css)}"`
    } else if (value === true) {
      attrs += ` ${name}`
    } else {
      attrs += ` ${name}="${escAttr(Array.isArray(value) ? value.join(" ") : String(value))}"`
    }
  }
  if (VOID.has(tag)) return new Html(`<${tag}${attrs}>`)
  return new Html(`<${tag}${attrs}>${render(children, RAW.has(tag))}</${tag}>`)
}

const components = {
  Callout: (props: { children?: unknown }) => jsx("div", { class: "callout", children: props.children }),
  Link: (props: { href: string; children?: unknown }) =>
    jsx("a", {
      href: props.href,
      ...(/^https?:/.test(props.href) ? { target: "_blank", rel: "noopener noreferrer" } : {}),
      children: props.children,
    }),
}

/* ------------------------------------------------------------------ */
/* posts                                                               */
/* ------------------------------------------------------------------ */

const isFresh = (out: string, src: string) =>
  existsSync(out) && statSync(out).mtimeMs >= statSync(src).mtimeMs

/** copy (and shrink, for images) a post's asset into public/, return its URL */
// bump to give every published post image a new name (and so skip caches)
// when the way they're made changes
const ASSET_VERSION = "2"
/** files written this run; anything else left in public/content is stale */
const published = new Set<string>()

async function publishAsset(slug: string, file: string) {
  const rel = path.relative(BLOG, file)
  const isImage = /\.(png|jpe?g)$/i.test(file)
  // the name carries a hash of the file, since /content/* is cached for a
  // week: a changed image must get a new URL to be seen
  const hash = crypto.createHash("sha1").update(ASSET_VERSION).update(readFileSync(file)).digest("hex").slice(0, 8)
  const outRel = rel.replace(/(\.[^.\/]+)$/, (ext) => `-${hash}${isImage ? ".webp" : ext}`)
  const out = path.join(PUBLIC, "content", slug, outRel)
  published.add(out)
  if (!existsSync(out)) {
    await fs.mkdir(path.dirname(out), { recursive: true })
    if (isImage) {
      // rotate() turns the photo upright from its EXIF orientation: phones
      // store pictures sideways with a note, and WebP doesn't keep the note
      await sharp(file).rotate().resize({ width: 1800, withoutEnlargement: true }).webp({ quality: 84 }).toFile(out)
    } else {
      await fs.copyFile(file, out)
    }
  }
  const meta = isImage ? await sharp(out).metadata() : undefined
  return {
    url: `/content/${slug}/${outRel.split(path.sep).join("/")}`,
    width: meta?.width,
    height: meta?.height,
  }
}

/** rewrite relative image/video sources to their published URLs */
const rehypeAssets = (slug: string) => () => async (tree: Root) => {
  const jobs: Promise<void>[] = []
  visit(tree, "element", (node: Element) => {
    if (!["img", "video", "source"].includes(node.tagName)) return
    const src = node.properties?.src
    if (typeof src !== "string" || /^(https?:|\/|data:)/.test(src)) return
    jobs.push(
      publishAsset(slug, path.join(BLOG, src)).then((asset) => {
        node.properties.src = asset.url
        if (node.tagName === "img") {
          node.properties.loading = "lazy"
          node.properties.decoding = "async"
          if (asset.width) node.properties.width = asset.width
          if (asset.height) node.properties.height = asset.height
        }
      }),
    )
  })
  await Promise.all(jobs)
}

const rehypeExternalLinks = () => (tree: Root) => {
  visit(tree, "element", (node: Element) => {
    if (node.tagName !== "a") return
    const href = node.properties?.href
    if (typeof href === "string" && /^https?:\/\//.test(href)) {
      node.properties.target = "_blank"
      node.properties.rel = "noopener noreferrer"
    }
  })
}

const rehypeTables = () => (tree: Root) => {
  visit(tree, "element", (node: Element, i, parent) => {
    if (node.tagName !== "table" || !parent || i == null) return
    parent.children[i] = {
      type: "element",
      tagName: "div",
      properties: { className: ["table-wrapper"] },
      children: [node],
    }
  })
}

/**
 * MDX imports can't run outside a bundler, so turn the leading import block
 * into plain exports: assets become URLs, config becomes a JSON literal, and
 * components are supplied through `components` instead.
 */
async function rewriteImports(slug: string, body: string) {
  const lines = body.split("\n")
  let i = 0
  const out: string[] = []
  for (; i < lines.length; i++) {
    const line = lines[i]!
    if (!line.trim()) continue
    const m = line.match(/^import\s+(.+?)\s+from\s+["'](.+?)["'];?\s*$/)
    if (!m) break
    const [, binding, source] = m as unknown as [string, string, string]
    if (source.startsWith("./")) {
      const { url } = await publishAsset(slug, path.join(BLOG, source))
      out.push(`export const ${binding} = ${JSON.stringify(url)}`)
    } else if (source === "~/config") {
      out.push(`export const ${binding.replace(/[{}\s]/g, "")} = ${JSON.stringify(site)}`)
    }
    // component imports (.astro) are provided via `components`
  }
  return [...out, "", ...lines.slice(i)].join("\n")
}

const expressiveCode = {
  themes: ["github-light", "github-dark"],
  useDarkModeMediaQuery: true,
  defaultProps: { wrap: true },
  styleOverrides: {
    codeFontSize: "13.5px",
    codeFontFamily: "var(--font-mono)",
    codeLineHeight: "1.7",
    borderRadius: "0",
    borderWidth: "2px",
    borderColor: "var(--ink)",
    frames: {
      shadowColor: "transparent",
      frameBoxShadowCssValue: "none",
    },
  },
}

type Post = {
  slug: string
  title: string
  date: string | null
  description: string | null
  lang: string | null
  isPage: boolean
  minutes: number
  html: string
}

async function buildPost(file: string): Promise<Post> {
  const slug = path.basename(file, ".mdx")
  const { data, content } = matter(readFileSync(file, "utf8"))
  const source = await rewriteImports(slug, content)
  const { default: Content } = await evaluate(source, {
    jsx: jsx as any,
    jsxs: jsx as any,
    Fragment: Fragment as any,
    development: false,
    remarkPlugins: [remarkGfm],
    rehypePlugins: [
      rehypeSlug,
      rehypeAssets(slug),
      [rehypeExpressiveCode, expressiveCode],
      rehypeExternalLinks,
      rehypeTables,
    ] as any,
    elementAttributeNameCase: "html",
    stylePropertyNameCase: "css",
  })
  const html = render(Content({ components } as any))

  // rough reading time: CJK reads by character, everything else by word
  const text = content.replace(/```[\s\S]*?```/g, "")
  const cjk = (text.match(/[㐀-鿿]/g) ?? []).length
  const words = text.replace(/[㐀-鿿]/g, " ").split(/\s+/).filter(Boolean).length

  return {
    slug,
    title: data.title,
    date: data.date ? new Date(data.date).toISOString() : null,
    description: data.description || data.ai_summary || null,
    // posts that don't say are Chinese when most of their prose is
    lang: data.lang ?? (cjk > words ? "zh-cn" : "en"),
    isPage: Boolean(data.is_page),
    minutes: Math.max(1, Math.round(cjk / 400 + words / 230)),
    html,
  }
}

const postFiles = (await fs.readdir(BLOG)).filter((f) => f.endsWith(".mdx"))
const posts = (await Promise.all(postFiles.map((f) => buildPost(path.join(BLOG, f))))).sort(
  (a, b) => (b.date ?? "").localeCompare(a.date ?? ""),
)
await fs.writeFile(path.join(GENERATED, "posts.json"), JSON.stringify(posts))

// a removed post's images and videos shouldn't ship with the next deploy
const contentDir = path.join(PUBLIC, "content")
const slugs = new Set(posts.map((p) => p.slug))
for (const dir of existsSync(contentDir) ? await fs.readdir(contentDir) : [])
  if (!slugs.has(dir)) await fs.rm(path.join(contentDir, dir), { recursive: true, force: true })
// and neither should the old copies of images that were replaced
for (const entry of existsSync(contentDir) ? await fs.readdir(contentDir, { recursive: true, withFileTypes: true }) : []) {
  const file = path.join(entry.parentPath, entry.name)
  if (entry.isFile() && !published.has(file)) await fs.rm(file)
}
console.log(`posts    ${posts.length} compiled`)

/* ------------------------------------------------------------------ */
/* gallery                                                             */
/* ------------------------------------------------------------------ */

const alts: Record<string, string> = JSON.parse(
  readFileSync(path.join(ROOT, "src/content/gallery-alts.json"), "utf8"),
)

const toHex = (n: number) => Math.round(n).toString(16).padStart(2, "0")

/** a vivid, mid-tone color rather than the (often white) dominant one */
async function vividColor(file: string) {
  const { data, info } = await sharp(file)
    .resize(32, 32, { fit: "inside" })
    .removeAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true })
  const pixels: { r: number; g: number; b: number; score: number }[] = []
  for (let i = 0; i < data.length; i += info.channels) {
    const r = data[i]!,
      g = data[i + 1]!,
      b = data[i + 2]!
    const max = Math.max(r, g, b) / 255
    const min = Math.min(r, g, b) / 255
    const l = (max + min) / 2
    const s = max === min ? 0 : (max - min) / (1 - Math.abs(2 * l - 1))
    pixels.push({ r, g, b, score: s * (1 - Math.abs(l - 0.5) * 1.6) })
  }
  pixels.sort((a, b) => b.score - a.score)
  const top = pixels.slice(0, Math.max(8, Math.round(pixels.length * 0.12)))
  const avg = (k: "r" | "g" | "b") => top.reduce((sum, p) => sum + p[k], 0) / top.length
  return `#${toHex(avg("r"))}${toHex(avg("g"))}${toHex(avg("b"))}`
}

const THUMBS = [320, 480, 640, 900]
const FULLS = [800, 1200, 1800]

async function variants(file: string, base: string, widths: number[], quality: number, width: number) {
  const out: { w: number; url: string }[] = []
  for (const w of [...new Set(widths.map((w) => Math.min(w, width)))]) {
    const name = `${base}-${w}.webp`
    const target = path.join(PUBLIC, "gallery", name)
    if (!isFresh(target, file)) await sharp(file).rotate().resize({ width: w }).webp({ quality }).toFile(target)
    out.push({ w, url: `/gallery/${name}` })
  }
  return out
}

const srcset = (list: { w: number; url: string }[]) => list.map((v) => `${v.url} ${v.w}w`).join(", ")

const cachePath = path.join(GENERATED, ".gallery-cache.json")
const cache: Record<string, { mtime: number; tint: string; lqip: string }> = existsSync(cachePath)
  ? JSON.parse(readFileSync(cachePath, "utf8"))
  : {}

await fs.mkdir(path.join(PUBLIC, "gallery"), { recursive: true })
const galleryFiles = (await fs.readdir(GALLERY))
  .filter((f) => /\.(png|jpe?g|webp|avif)$/i.test(f))
  .sort((a, b) => b.localeCompare(a)) // newest first

const gallery = await Promise.all(
  galleryFiles.map(async (name, index) => {
    const file = path.join(GALLERY, name)
    // the size as shown, after any EXIF rotation
    const info = await sharp(file).metadata()
    const width = info.autoOrient?.width ?? info.width ?? 0
    const height = info.autoOrient?.height ?? info.height ?? 0
    const base = name.replace(/\.[^.]+$/, "")
    const mtime = statSync(file).mtimeMs
    let meta = cache[name]
    if (!meta || meta.mtime !== mtime) {
      const lqip = await sharp(file).rotate().resize(16, 16, { fit: "inside" }).webp({ quality: 50 }).toBuffer()
      meta = { mtime, tint: await vividColor(file), lqip: `data:image/webp;base64,${lqip.toString("base64")}` }
      cache[name] = meta
    }
    const thumbs = await variants(file, base, THUMBS, 78, width)
    const fulls = await variants(file, base, FULLS, 86, width)
    return {
      id: String(index + 1).padStart(2, "0"),
      file: name,
      alt: alts[name] ?? `Gallery image ${index + 1}`,
      caption: alts[name] ?? "",
      width,
      height,
      tint: meta.tint,
      lqip: meta.lqip,
      thumb: { src: thumbs[1]?.url ?? thumbs[0]!.url, srcset: srcset(thumbs) },
      full: { src: fulls.at(-1)!.url, srcset: srcset(fulls) },
    }
  }),
)
await fs.writeFile(cachePath, JSON.stringify(cache))
await fs.writeFile(path.join(GENERATED, "gallery.json"), JSON.stringify(gallery))
console.log(`gallery  ${gallery.length} images`)

/* ------------------------------------------------------------------ */
/* open graph images                                                   */
/* ------------------------------------------------------------------ */

const fonts = ([400, 700] as const).map((weight) => ({
  name: "Noto Sans SC",
  weight,
  style: "normal" as const,
  data: readFileSync(
    path.join(ROOT, `node_modules/@fontsource/noto-sans-sc/files/noto-sans-sc-chinese-simplified-${weight}-normal.woff`),
  ),
}))

const ogPages = [
  { name: "index", title: site.title, description: site.description },
  { name: "gallery", title: "Gallery", description: "低空飞行的图片" },
  { name: "uses", title: "Uses", description: "A living document of the tools, software, and hardware I use" },
  { name: "donate", title: "Donate", description: site.description },
  ...posts.map((p) => ({ name: p.slug, title: p.title, description: p.description ?? site.description })),
]

await fs.mkdir(path.join(PUBLIC, "og"), { recursive: true })
const ogStampsPath = path.join(GENERATED, ".og-cache.json")
const ogStamps: Record<string, string> = existsSync(ogStampsPath)
  ? JSON.parse(readFileSync(ogStampsPath, "utf8"))
  : {}
let ogMade = 0
for (const page of ogPages) {
  const out = path.join(PUBLIC, "og", `${page.name}.png`)
  const hash = crypto.createHash("sha1").update(`${page.title}\n${page.description}`).digest("hex")
  if (existsSync(out) && ogStamps[page.name] === hash) continue
  const svg = await satori((await simpleBlog(page)) as any, { width: 1200, height: 630, fonts })
  await fs.writeFile(out, new Resvg(svg).render().asPng())
  ogStamps[page.name] = hash
  ogMade++
}
// and neither should the preview images of pages that are gone
const ogNames = new Set(ogPages.map((p) => p.name))
for (const file of await fs.readdir(path.join(PUBLIC, "og"))) {
  const name = file.replace(/\.png$/, "")
  if (ogNames.has(name)) continue
  await fs.rm(path.join(PUBLIC, "og", file), { force: true })
  delete ogStamps[name]
}
await fs.writeFile(ogStampsPath, JSON.stringify(ogStamps))
console.log(`og       ${ogPages.length} images (${ogMade} rendered)`)
/* ------------------------------------------------------------------ */
/* the Chinese pixel font, cut down to the characters it can show      */
/* ------------------------------------------------------------------ */

// The whole font is ~600 KB. It's only used for the interface (pixel
// type), never post bodies, so keep the characters the interface, project
// names, post titles and headings can show, plus dates and punctuation.
const CJK = /[\u2E80-\u2FDF\u3000-\u303F\u3040-\u30FF\u3400-\u4DBF\u4E00-\u9FFF\uF900-\uFAFF\uFE30-\uFE4F\uFF00-\uFFEF]/g
const chars = new Set<string>("年月日周一二三四五六七八九十星期上下午，。、：；？！“”‘’（）《》【】「」…—·")
const collect = (text: string) => {
  for (const ch of text.match(CJK) ?? []) chars.add(ch)
}
async function scan(dir: string) {
  for (const entry of await fs.readdir(dir, { withFileTypes: true })) {
    const file = path.join(dir, entry.name)
    if (entry.isDirectory()) await scan(file)
    else if (/\.(tsx?|html)$/.test(entry.name)) collect(readFileSync(file, "utf8"))
  }
}
await scan(path.join(ROOT, "src/os"))
await scan(path.join(ROOT, "src/lib"))
for (const post of posts) {
  collect(post.title)
  for (const [, heading] of post.html.matchAll(/<h[1-4][^>]*>([\s\S]*?)<\/h[1-4]>/g)) collect(heading!)
}

const cjkSource = readFileSync(
  path.join(ROOT, "node_modules/@fontsource/fusion-pixel-12px-proportional-sc/files/fusion-pixel-12px-proportional-sc-latin-400-normal.woff2"),
)
const cjkFont = await subsetFont(cjkSource, [...chars].sort().join(""), { targetFormat: "woff2" })
const cjkName = `egoistos-cjk-${crypto.createHash("sha1").update(cjkFont).digest("hex").slice(0, 10)}.woff2`
const fontsDir = path.join(PUBLIC, "fonts")
await fs.mkdir(fontsDir, { recursive: true })
for (const f of await fs.readdir(fontsDir)) if (f.startsWith("egoistos-cjk-") && f !== cjkName) await fs.rm(path.join(fontsDir, f))
await fs.writeFile(path.join(fontsDir, cjkName), cjkFont)
await fs.writeFile(
  path.join(GENERATED, "fonts.css"),
  `/* generated by scripts/build-content.ts */
@font-face {
  font-family: "EgoistOS CJK";
  font-style: normal;
  font-weight: 400 700;
  font-display: swap;
  src: url("/fonts/${cjkName}") format("woff2");
  unicode-range: U+2E80-2FDF, U+3000-303F, U+3040-30FF, U+3400-4DBF, U+4E00-9FFF, U+F900-FAFF, U+FE30-FE4F, U+FF00-FFEF;
}
`,
)
// so the page can preload it by its hashed name
await fs.writeFile(path.join(GENERATED, "fonts.json"), JSON.stringify({ cjk: `/fonts/${cjkName}` }))
console.log(`font     ${chars.size} CJK characters, ${Math.round(cjkSource.length / 1024)} KB -> ${Math.round(cjkFont.length / 1024)} KB`)

/* ------------------------------------------------------------------ */
/* app icons at the size they're shown                                 */
/* ------------------------------------------------------------------ */

// shown at 44px in the dock and 72px in Info windows: 144px covers both on
// retina screens, at a few KB instead of the 20-60 KB originals
const iconsSrc = path.join(ROOT, "src/assets/projects")
const iconsDir = path.join(PUBLIC, "icons")
await fs.mkdir(iconsDir, { recursive: true })
for (const file of await fs.readdir(iconsSrc)) {
  const id = file.replace(/\.(png|svg)$/, "")
  const out = path.join(iconsDir, `${id}.webp`)
  const src = path.join(iconsSrc, file)
  if (!isFresh(out, src)) await sharp(src, { density: 300 }).resize(144, 144).webp({ quality: 88 }).toFile(out)
}
console.log(`icons    ${(await fs.readdir(iconsDir)).length} at 144px`)

console.log(`content  done in ${Math.round(performance.now() - started)}ms`)
