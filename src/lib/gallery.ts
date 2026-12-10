import path from "node:path"
import sharp from "sharp"
import { getImage } from "astro:assets"
import type { ImageMetadata } from "astro"

const modules = import.meta.glob<{ default: ImageMetadata }>(
  "../assets/gallery/*.{png,jpg,jpeg,webp,avif}",
  { eager: true },
)

/** descriptive alt text, keyed by file name; anything missing falls back */
const alts: Record<string, string> = {
  "ChatGPT Image Dec 10, 2026, 08_15_51 PM.png":
    "In a blue hoodie on a rooftop at dusk",
  "ChatGPT Image Dec 10, 2026, 08_16_29 PM.png":
    "A silhouette breaking free of chains at sunset",
  "ChatGPT Image Dec 10, 2026, 08_16_36 PM.png":
    "Arms wide open in a field of daisies, wearing a number 10 jersey",
  "ChatGPT Image Dec 10, 2026, 08_16_52 PM.png":
    "Surrounded by a wall of glowing orange screens",
  "ChatGPT Image Dec 10, 2026, 08_17_00 PM.png":
    "A sick chibi in bed, surrounded by tissues",
  "ChatGPT Image Dec 10, 2026, 08_17_16 PM.png":
    "A doodle portrait, hand on chin, among flowers and stars",
  "ChatGPT Image Dec 10, 2026, 08_17_32 PM.png":
    "Mid-jump, kicking toward the camera",
  "ChatGPT Image Dec 10, 2026, 08_17_55 PM.png":
    "A manga close-up with a speech bubble: 会赢的。",
  "ChatGPT Image Dec 10, 2026, 08_18_05 PM.png":
    "Posing in a lilac sweater against a pastel backdrop",
  "ChatGPT Image Dec 10, 2026, 08_18_10 PM.png":
    "A pencil sketch of coding at a desk, feet up on the chair",
  "ChatGPT Image Dec 10, 2026, 08_18_20 PM.png":
    "Two crying chibis: 上班打工 and 独立开发",
  "ChatGPT Image Dec 10, 2026, 08_18_37 PM.png":
    "Lying awake in bed, eyes wide open",
  "ChatGPT Image Dec 10, 2026, 08_18_46 PM.png":
    "Putting on clown makeup in the mirror",
  "ChatGPT Image Dec 10, 2026, 08_18_54 PM.png":
    "Scrolling on the phone while on the toilet",
  "ChatGPT Image Dec 10, 2026, 08_19_03 PM.png": "A glossy chibi close-up",
  "ChatGPT Image Dec 10, 2026, 08_19_23 PM.png":
    "Walking along the shore, framed by a camera viewfinder",
  "Pasted 2026-12-10 at 8.15.14 PM.png":
    "A sheet of poses, one pouring a rainbow from a bottle",
  "Urban canyon at dusk with panda.png":
    "Looking up through an urban canyon of skyscrapers at dusk",
  "温馨的室内午后时光.png": "A cozy afternoon on the sofa with a laptop",
  "ChatGPT Image Dec 10, 2026, 08_21_05 PM.png":
    "Blue-lit in sunglasses amid ChatWise $10K revenue headlines",
  "ChatGPT Image Dec 10, 2026, 08_21_15 PM.png":
    'Wearing a "CHATWISE 最大的粉丝" tee with Pochita perched on one shoulder',
  "ChatGPT Image Dec 10, 2026, 08_21_43 PM.png":
    "Joker-styled, with green hair, sunglasses and clown makeup",
  "ChatGPT Image Dec 10, 2026, 08_21_57 PM.png":
    "Wearing sunglasses against a yellow background, chin in hand",
  "ChatGPT Image Dec 10, 2026, 08_22_11 PM.png":
    "Grey-haired in sunglasses, insisting 「不要怕，是技術性調整」",
  "ChatGPT Image Dec 10, 2026, 08_22_17 PM.png":
    "Pointing upward in sunglasses beside a bold “閃電” sound effect",
  "ChatGPT Image Dec 10, 2026, 08_22_23 PM.png":
    "Sweating behind sunglasses as the stock chart plunges",
  "ChatGPT Image Dec 10, 2026, 08_22_32 PM.png":
    "Hoisting a giant plush shark overhead in a blazer",
  "ChatGPT Image Dec 10, 2026, 08_22_48 PM.png":
    'Holding a "CHATWISE" sign while wearing sunglasses',
  "ChatGPT Image Dec 10, 2026, 08_23_04 PM.png":
    "Wearing sunglasses and a red backpack beside a Steam Deck, MacBook and AirPods",
  "ChatGPT Image Dec 10, 2026, 08_23_39 PM.png":
    "Hiding a blushing face behind an outstretched hand",
  "ChatGPT Image Dec 10, 2026, 08_23_47 PM.png":
    "Cooking bacon and eggs shirtless in sunglasses while someone clings to the arm",
  "ChatGPT Image Dec 10, 2026, 08_23_56 PM.png":
    "Exhaling cold breath in sunglasses and a red scarf",
  "ChatGPT Image Dec 10, 2026, 08_24_04 PM.png":
    "Posing twice as the Statue of Liberty, raising 100-yuan notes and dollars",
  "ChatGPT Image Dec 10, 2026, 08_24_08 PM.png":
    "Dabbing in sunglasses and a white turtleneck",
  "ChatGPT Image Dec 10, 2026, 08_24_13 PM.png":
    "Drinking from a large bottle while wearing dark sunglasses",
  "ChatGPT Image Dec 10, 2026, 08_24_18 PM.png":
    "Wearing sunglasses and a white shirt, looking cool",
  "ChatGPT Image Dec 10, 2026, 08_24_32 PM.png":
    "Lounging among crumpled tissues in sunglasses, beside a tissue box",
  "ChatGPT Image Dec 10, 2026, 08_24_39 PM.png":
    "Sitting on a concrete ledge beneath a lone bird in an orange sky",
  "ChatGPT Image Dec 10, 2026, 08_24_46 PM.png":
    "Sitting on a wooden stool in sunglasses against a blank wall",
  "ChatGPT Image Dec 10, 2026, 08_24_56 PM.png":
    "Glowing green eyes beneath neon streaks in the dark",
  "ChatGPT Image Dec 10, 2026, 08_25_01 PM.png":
    "Driving through neon-lit city streets on a rainy night",
  "ChatGPT Image Dec 10, 2026, 08_25_09 PM.png":
    "Being poked in the mouth by a pink-haired character's finger",
  "ChatGPT Image Dec 10, 2026, 08_25_18 PM.png":
    "Smoking by a rainy vending machine in sunglasses and a black jacket",
  "ChatGPT Image Dec 10, 2026, 08_25_27 PM.png":
    'Sunglasses and black jacket against yellow "低空飞行" backdrop',
  "ChatGPT Image Dec 10, 2026, 08_25_51 PM.png":
    "Selfie with a grinning glasses-wearing companion on a busy street",
  "ChatGPT Image Dec 10, 2026, 08_25_57 PM.png":
    "Adjusting sunglasses while wearing a black cardigan, tie and backpack",
  "ChatGPT Image Dec 10, 2026, 08_26_05 PM.png":
    "Unimpressed stare with grey bangs and blushing cheeks",
  "ChatGPT Image Dec 10, 2026, 08_26_10 PM.png":
    "Reading a newspaper in dark sunglasses",
  "ChatGPT Image Dec 10, 2026, 08_26_18 PM.png":
    "Grinning behind sunglasses and blushing, wishing to be your boyfriend",
  "ChatGPT Image Dec 10, 2026, 08_26_24 PM.png":
    "Wearing sunglasses, a blue coat and yellow scarf, exhaling すぅっ…",
  "ChatGPT Image Dec 10, 2026, 08_26_31 PM.png":
    "Glancing sideways with a slight blush",
  "ChatGPT Image Dec 10, 2026, 08_26_39 PM.png":
    "Eating cake in sunglasses at a café",
  "ChatGPT Image Dec 10, 2026, 08_26_44 PM.png":
    "Lighting a cigarette in a doorway",
  "ChatGPT Image Dec 10, 2026, 08_26_52 PM.png":
    "Surrounded by suited men offering lighters for a cigarette",
  "ChatGPT Image Dec 10, 2026, 08_26_59 PM.png":
    "Smoking a cigarette on a sunny balcony overlooking suburban rooftops",
  "ChatGPT Image Dec 10, 2026, 08_27_09 PM.png":
    "Slurping ramen in sunglasses at a noodle shop counter",
  "ChatGPT Image Dec 10, 2026, 08_27_15 PM.png":
    'Blushing in sunglasses, chin on hand: "mygo 音乐"',
  "ChatGPT Image Dec 10, 2026, 08_27_26 PM.png":
    "Golden-winged figure in sunglasses gazing upward against black",
  "ChatGPT Image Dec 10, 2026, 08_27_33 PM.png":
    "Headphones and sunglasses over a dark sweater vest and striped tie",
  "ChatGPT Image Dec 10, 2026, 08_27_41 PM.png":
    "Profile portrait in sunglasses dissolving into blue glitch, sky and code",
  "ChatGPT Image Dec 10, 2026, 08_27_53 PM.png":
    "Grinning in dark sunglasses and a black tee",
  "ChatGPT Image Dec 10, 2026, 08_28_02 PM.png":
    "Laughing in dark sunglasses with a hand over the mouth",
  "ChatGPT Image Dec 10, 2026, 08_28_10 PM.png":
    "Sipping a canned drink on the floor amid scattered cans and cigarette packs",
  "ChatGPT Image Dec 10, 2026, 08_28_18 PM.png":
    "Two office-clad women flanking a shirtless figure in sunglasses and blue shorts",
  "ChatGPT Image Dec 10, 2026, 08_28_33 PM.png":
    "Being fed a bite, then kissing a pink-haired companion in two panels",
  "ChatGPT Image Dec 10, 2026, 08_28_42 PM.png":
    "Brushing teeth beside a companion in a tiled bathroom",
  "ChatGPT Image Dec 10, 2026, 08_28_50 PM.png":
    "In sunglasses against a yellow background",
  "ChatGPT Image Dec 10, 2026, 08_28_57 PM.png":
    "Wearing a blue shark onesie and black sunglasses",
  "ChatGPT Image Dec 10, 2026, 08_29_03 PM.png":
    "Carrying a smiling girl in a burgundy blazer and loafers",
  "ChatGPT Image Dec 10, 2026, 08_29_13 PM.png":
    "Washing a plate at a kitchen sink, water splashing, wearing sunglasses",
  "ChatGPT Image Dec 10, 2026, 08_29_19 PM.png":
    "Smoking barefoot in sunglasses outside a grimy alley doorway",
  "独特的漫画风格肖像.png":
    "Posing in sunglasses, framing the shot with both hands",
  "Gemini_Generated_Image (1).jpeg":
    "Peering up through black glasses with mouth open toward a gloved finger",
  "Gemini_Generated_Image (2).jpeg":
    "Leaning back in sunglasses and a black tee with a MYGO waistband",
  "Gemini_Generated_Image (3).jpeg":
    "Drinking beer at a crowded street food stall with grilled skewers",
  "Gemini_Generated_Image (4).jpeg":
    "Blushing as a white-haired girl whispers in the ear",
  "Gemini_Generated_Image.jpeg":
    "Being hugged tightly by a blushing blonde classmate",
}

export type GalleryItem = {
  id: string
  alt: string
  /** hand-written description, empty when none has been written yet */
  caption: string
  width: number
  height: number
  src: ImageMetadata
  /** tiny inline blur-up placeholder */
  placeholder: string
  /** the most vivid color in the image, tints hover + lightbox */
  tint: string
  full: { src: string; srcset: string }
}

const toHex = (n: number) => Math.round(n).toString(16).padStart(2, "0")

/** pick a vivid, mid-tone color rather than the (often white) dominant one */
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
  const avg = (k: "r" | "g" | "b") =>
    top.reduce((sum, p) => sum + p[k], 0) / top.length

  return `#${toHex(avg("r"))}${toHex(avg("g"))}${toHex(avg("b"))}`
}

async function placeholder(file: string) {
  const buf = await sharp(file)
    .resize(16, 16, { fit: "inside" })
    .webp({ quality: 50 })
    .toBuffer()
  return `data:image/webp;base64,${buf.toString("base64")}`
}

export async function getGallery(): Promise<GalleryItem[]> {
  const entries = Object.entries(modules).sort(([a], [b]) => a.localeCompare(b))

  return Promise.all(
    entries.map(async ([key, mod], index) => {
      const name = path.basename(key)
      const file = path.join(process.cwd(), "src", key.replace(/^\.\.\//, ""))
      const src = mod.default

      const [tint, lqip, full] = await Promise.all([
        vividColor(file),
        placeholder(file),
        getImage({
          src,
          widths: [...new Set([800, 1200, src.width])].filter(
            (w) => w <= src.width,
          ),
          format: "webp",
          quality: 86,
        }),
      ])

      return {
        id: String(index + 1).padStart(2, "0"),
        alt: alts[name] ?? `Gallery image ${index + 1}`,
        caption: alts[name] ?? "",
        width: src.width,
        height: src.height,
        src,
        placeholder: lqip,
        tint,
        full: { src: full.src, srcset: full.srcSet.attribute },
      }
    }),
  )
}
