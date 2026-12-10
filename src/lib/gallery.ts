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
  "2026-12-10-201551-blue-hoodie-rooftop-dusk.png":
    "In a blue hoodie on a rooftop at dusk",
  "2026-12-10-201629-silhouette-breaking-free-chains-sunset.png":
    "A silhouette breaking free of chains at sunset",
  "2026-12-10-201636-arms-wide-open-field-daisies-wearing-number-10-jersey.png":
    "Arms wide open in a field of daisies, wearing a number 10 jersey",
  "2026-12-10-201652-surrounded-wall-glowing-orange-screens.png":
    "Surrounded by a wall of glowing orange screens",
  "2026-12-10-201700-sick-chibi-bed-surrounded-tissues.png":
    "A sick chibi in bed, surrounded by tissues",
  "2026-12-10-201716-doodle-portrait-hand-chin-among-flowers-stars.png":
    "A doodle portrait, hand on chin, among flowers and stars",
  "2026-12-10-201732-mid-jump-kicking-toward-camera.png":
    "Mid-jump, kicking toward the camera",
  "2026-12-10-201755-manga-close-up-speech-bubble.png":
    "A manga close-up with a speech bubble: 会赢的。",
  "2026-12-10-201805-posing-lilac-sweater-against-pastel-backdrop.png":
    "Posing in a lilac sweater against a pastel backdrop",
  "2026-12-10-201810-pencil-sketch-coding-desk-feet-up-chair.png":
    "A pencil sketch of coding at a desk, feet up on the chair",
  "2026-12-10-201820-two-crying-chibis.png":
    "Two crying chibis: 上班打工 and 独立开发",
  "2026-12-10-201837-lying-awake-bed-eyes-wide-open.png":
    "Lying awake in bed, eyes wide open",
  "2026-12-10-201846-putting-clown-makeup-mirror.png":
    "Putting on clown makeup in the mirror",
  "2026-12-10-201854-scrolling-phone-toilet.png":
    "Scrolling on the phone while on the toilet",
  "2026-12-10-201903-glossy-chibi-close-up.png": "A glossy chibi close-up",
  "2026-12-10-201923-walking-along-shore-framed-camera-viewfinder.png":
    "Walking along the shore, framed by a camera viewfinder",
  "2026-12-10-201514-sheet-poses-one-pouring-rainbow-from-bottle.png":
    "A sheet of poses, one pouring a rainbow from a bottle",
  "2026-12-10-201646-looking-up-through-urban-canyon-skyscrapers-dusk.png":
    "Looking up through an urban canyon of skyscrapers at dusk",
  "2026-12-10-201915-cozy-afternoon-sofa-laptop.png":
    "A cozy afternoon on the sofa with a laptop",
  "2026-12-10-202105-blue-lit-sunglasses-amid-chatwise-10k-revenue-headlines.png":
    "Blue-lit in sunglasses amid ChatWise $10K revenue headlines",
  "2026-12-10-202115-wearing-chatwise-tee-pochita-perched-one-shoulder.png":
    'Wearing a "CHATWISE 最大的粉丝" tee with Pochita perched on one shoulder',
  "2026-12-10-202143-joker-styled-green-hair-sunglasses-clown-makeup.png":
    "Joker-styled, with green hair, sunglasses and clown makeup",
  "2026-12-10-202157-wearing-sunglasses-against-yellow-background-chin-hand.png":
    "Wearing sunglasses against a yellow background, chin in hand",
  "2026-12-10-202211-grey-haired-sunglasses-insisting.png":
    "Grey-haired in sunglasses, insisting 「不要怕，是技術性調整」",
  "2026-12-10-202217-pointing-upward-sunglasses-beside-bold-sound-effect.png":
    "Pointing upward in sunglasses beside a bold “閃電” sound effect",
  "2026-12-10-202223-sweating-behind-sunglasses-stock-chart-plunges.png":
    "Sweating behind sunglasses as the stock chart plunges",
  "2026-12-10-202232-hoisting-giant-plush-shark-overhead-blazer.png":
    "Hoisting a giant plush shark overhead in a blazer",
  "2026-12-10-202248-holding-chatwise-sign-wearing-sunglasses.png":
    'Holding a "CHATWISE" sign while wearing sunglasses',
  "2026-12-10-202304-wearing-sunglasses-red-backpack-beside-steam-deck-macbook.png":
    "Wearing sunglasses and a red backpack beside a Steam Deck, MacBook and AirPods",
  "2026-12-10-202339-hiding-blushing-face-behind-outstretched-hand.png":
    "Hiding a blushing face behind an outstretched hand",
  "2026-12-10-202347-cooking-bacon-eggs-shirtless-sunglasses-someone-clings-arm.png":
    "Cooking bacon and eggs shirtless in sunglasses while someone clings to the arm",
  "2026-12-10-202356-exhaling-cold-breath-sunglasses-red-scarf.png":
    "Exhaling cold breath in sunglasses and a red scarf",
  "2026-12-10-202404-posing-twice-statue-liberty-raising-100-yuan-notes-dollars.png":
    "Posing twice as the Statue of Liberty, raising 100-yuan notes and dollars",
  "2026-12-10-202408-dabbing-sunglasses-white-turtleneck.png":
    "Dabbing in sunglasses and a white turtleneck",
  "2026-12-10-202413-drinking-from-large-bottle-wearing-dark-sunglasses.png":
    "Drinking from a large bottle while wearing dark sunglasses",
  "2026-12-10-202418-wearing-sunglasses-white-shirt-looking-cool.png":
    "Wearing sunglasses and a white shirt, looking cool",
  "2026-12-10-202432-lounging-among-crumpled-tissues-sunglasses-beside-tissue-box.png":
    "Lounging among crumpled tissues in sunglasses, beside a tissue box",
  "2026-12-10-202439-sitting-concrete-ledge-beneath-lone-bird-orange-sky.png":
    "Sitting on a concrete ledge beneath a lone bird in an orange sky",
  "2026-12-10-202446-sitting-wooden-stool-sunglasses-against-blank-wall.png":
    "Sitting on a wooden stool in sunglasses against a blank wall",
  "2026-12-10-202456-glowing-green-eyes-beneath-neon-streaks-dark.png":
    "Glowing green eyes beneath neon streaks in the dark",
  "2026-12-10-202501-driving-through-neon-lit-city-streets-rainy-night.png":
    "Driving through neon-lit city streets on a rainy night",
  "2026-12-10-202509-being-poked-mouth-pink-haired-character-finger.png":
    "Being poked in the mouth by a pink-haired character's finger",
  "2026-12-10-202518-smoking-rainy-vending-machine-sunglasses-black-jacket.png":
    "Smoking by a rainy vending machine in sunglasses and a black jacket",
  "2026-12-10-202527-sunglasses-black-jacket-against-yellow-backdrop.png":
    'Sunglasses and black jacket against yellow "低空飞行" backdrop',
  "2026-12-10-202551-selfie-grinning-glasses-wearing-companion-busy-street.png":
    "Selfie with a grinning glasses-wearing companion on a busy street",
  "2026-12-10-202557-adjusting-sunglasses-wearing-black-cardigan-tie-backpack.png":
    "Adjusting sunglasses while wearing a black cardigan, tie and backpack",
  "2026-12-10-202605-unimpressed-stare-grey-bangs-blushing-cheeks.png":
    "Unimpressed stare with grey bangs and blushing cheeks",
  "2026-12-10-202610-reading-newspaper-dark-sunglasses.png":
    "Reading a newspaper in dark sunglasses",
  "2026-12-10-202618-grinning-behind-sunglasses-blushing-wishing-be-your.png":
    "Grinning behind sunglasses and blushing, wishing to be your boyfriend",
  "2026-12-10-202624-wearing-sunglasses-blue-coat-yellow-scarf-exhaling.png":
    "Wearing sunglasses, a blue coat and yellow scarf, exhaling すぅっ…",
  "2026-12-10-202631-glancing-sideways-slight-blush.png":
    "Glancing sideways with a slight blush",
  "2026-12-10-202639-eating-cake-sunglasses-cafe.png":
    "Eating cake in sunglasses at a café",
  "2026-12-10-202644-lighting-cigarette-doorway.png":
    "Lighting a cigarette in a doorway",
  "2026-12-10-202652-surrounded-suited-men-offering-lighters-cigarette.png":
    "Surrounded by suited men offering lighters for a cigarette",
  "2026-12-10-202659-smoking-cigarette-sunny-balcony-overlooking-suburban.png":
    "Smoking a cigarette on a sunny balcony overlooking suburban rooftops",
  "2026-12-10-202709-slurping-ramen-sunglasses-noodle-shop-counter.png":
    "Slurping ramen in sunglasses at a noodle shop counter",
  "2026-12-10-202715-blushing-sunglasses-chin-hand-mygo.png":
    'Blushing in sunglasses, chin on hand: "mygo 音乐"',
  "2026-12-10-202726-golden-winged-figure-sunglasses-gazing-upward-against-black.png":
    "Golden-winged figure in sunglasses gazing upward against black",
  "2026-12-10-202733-headphones-sunglasses-over-dark-sweater-vest-striped-tie.png":
    "Headphones and sunglasses over a dark sweater vest and striped tie",
  "2026-12-10-202741-profile-portrait-sunglasses-dissolving-into-blue-glitch-sky.png":
    "Profile portrait in sunglasses dissolving into blue glitch, sky and code",
  "2026-12-10-202753-grinning-dark-sunglasses-black-tee.png":
    "Grinning in dark sunglasses and a black tee",
  "2026-12-10-202802-laughing-dark-sunglasses-hand-over-mouth.png":
    "Laughing in dark sunglasses with a hand over the mouth",
  "2026-12-10-202810-sipping-canned-drink-floor-amid-scattered-cans-cigarette.png":
    "Sipping a canned drink on the floor amid scattered cans and cigarette packs",
  "2026-12-10-202818-two-office-clad-women-flanking-shirtless-figure-sunglasses.png":
    "Two office-clad women flanking a shirtless figure in sunglasses and blue shorts",
  "2026-12-10-202833-being-fed-bite-then-kissing-pink-haired-companion-two-panels.png":
    "Being fed a bite, then kissing a pink-haired companion in two panels",
  "2026-12-10-202842-brushing-teeth-beside-companion-tiled-bathroom.png":
    "Brushing teeth beside a companion in a tiled bathroom",
  "2026-12-10-202850-sunglasses-against-yellow-background.png":
    "In sunglasses against a yellow background",
  "2026-12-10-202857-wearing-blue-shark-onesie-black-sunglasses.png":
    "Wearing a blue shark onesie and black sunglasses",
  "2026-12-10-202903-carrying-smiling-girl-burgundy-blazer-loafers.png":
    "Carrying a smiling girl in a burgundy blazer and loafers",
  "2026-12-10-202913-washing-plate-kitchen-sink-water-splashing-wearing.png":
    "Washing a plate at a kitchen sink, water splashing, wearing sunglasses",
  "2026-12-10-202919-smoking-barefoot-sunglasses-outside-grimy-alley-doorway.png":
    "Smoking barefoot in sunglasses outside a grimy alley doorway",
  "2026-12-10-202205-posing-sunglasses-framing-shot-both-hands.png":
    "Posing in sunglasses, framing the shot with both hands",
  "2026-12-10-210232-peering-up-through-black-glasses-mouth-open-toward-gloved.jpg":
    "Peering up through black glasses with mouth open toward a gloved finger",
  "2026-12-10-210243-leaning-back-sunglasses-black-tee-mygo-waistband.jpg":
    "Leaning back in sunglasses and a black tee with a MYGO waistband",
  "2026-12-10-210347-drinking-beer-crowded-street-food-stall-grilled-skewers.jpg":
    "Drinking beer at a crowded street food stall with grilled skewers",
  "2026-12-10-210406-blushing-white-haired-girl-whispers-ear.jpg":
    "Blushing as a white-haired girl whispers in the ear",
  "2026-12-10-210223-being-hugged-tightly-blushing-blonde-classmate.jpg":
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
  const entries = Object.entries(modules).sort(([a], [b]) => b.localeCompare(a)) // newest first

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
