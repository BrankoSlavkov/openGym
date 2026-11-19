// The recap as a picture (lib/recap.js): "Your week" or "Your month", its dates, four tiles
// (workouts, volume, records, streak), the muscle it hit most, and the brand. Drawn on the device
// with the share cards' palette and footer (lib/card-draw.js); shared through components/ShareCard.jsx.
import { FORMATS, cardPalette, drawBrand, roundRect } from './card-draw.ts'
import type { CardFormat, CardStyle, CardPalette } from './card-draw.ts'
import { makeCanvas, toPng, currentAccent, isRtl } from './share-image.ts'
import { CARD_FONT, fitSize } from './workout-card.ts'

interface RecapWords {
  title: string
  dates: string
  tiles: { label: string; value: string | number }[]
  top?: string | null
}

/**
 * The words the card shows, from the caller: { title, dates, tiles: [{ label, value }] (four),
 * top }.
 */
export function drawRecapCard(
  ctx: CanvasRenderingContext2D,
  words: RecapWords,
  {
    width,
    height,
    colors,
    family = CARD_FONT,
    rtl = false,
  }: {
    width: number
    height: number
    colors: CardPalette
    family?: string
    rtl?: boolean
  },
) {
  const pad = 80
  const measure = (text: string, weight: number, size: number) => {
    ctx.font = `${weight} ${size}px ${family}`
    return ctx.measureText(String(text)).width
  }
  // Every line shrinks to its room so a long volume or a long translation stays inside the padding.
  const font = (text: string, weight: number, max: number, room: number) => {
    ctx.font = `${weight} ${fitSize(String(text ?? ''), room, measure, weight, max)}px ${family}`
  }
  ctx.fillStyle = colors.bg
  ctx.fillRect(0, 0, width, height)
  ctx.direction = rtl ? 'rtl' : 'ltr'
  ctx.textAlign = rtl ? 'right' : 'left'
  const x0 = rtl ? width - pad : pad
  const story = height > width * 1.4
  let y = story ? 300 : 170
  ctx.fillStyle = colors.accText || colors.acc
  font(words.dates, 700, 40, width - pad * 2)
  ctx.fillText(words.dates, x0, y)
  y += story ? 110 : 96
  ctx.fillStyle = colors.label
  font(words.title, 800, story ? 104 : 92, width - pad * 2)
  ctx.fillText(words.title, x0, y)
  y += story ? 90 : 60
  const gap = 28
  const tw = (width - pad * 2 - gap) / 2
  const th = story ? 300 : 210
  const room = tw - 88
  // One size for all four numbers, so the tiles still match when one of them has to shrink.
  const valueSize = Math.min(
    ...words.tiles.slice(0, 4).map((tile) => fitSize(String(tile.value), room, measure, 800, story ? 96 : 76)),
  )
  words.tiles.slice(0, 4).forEach((tile, i) => {
    const col = rtl ? 1 - (i % 2) : i % 2
    const tx = pad + col * (tw + gap)
    const ty = y + Math.floor(i / 2) * (th + gap)
    ctx.fillStyle = colors.surface
    roundRect(ctx, tx, ty, tw, th, 36)
    ctx.fill()
    const ix = rtl ? tx + tw - 44 : tx + 44
    ctx.fillStyle = colors.label
    ctx.font = `800 ${valueSize}px ${family}`
    ctx.fillText(String(tile.value), ix, ty + th * 0.52)
    ctx.fillStyle = colors.label2
    font(tile.label, 600, story ? 40 : 34, room)
    ctx.fillText(String(tile.label), ix, ty + th * 0.52 + (story ? 70 : 56))
  })
  y += th * 2 + gap + (story ? 120 : 76)
  if (words.top) {
    ctx.fillStyle = colors.label2
    font(words.top, 600, story ? 44 : 36, width - pad * 2)
    ctx.fillText(words.top, x0, y)
  }
  drawBrand(ctx, { x: pad, y: height - (story ? 140 : 80), width: width - pad * 2, colors, family })
}

/** The picture as a PNG blob, or null where there is no canvas. */
export async function recapCardImage(
  words: RecapWords,
  { format = 'story', style = 'dark' }: { format?: CardFormat; style?: CardStyle } = {},
) {
  const { width, height } = FORMATS[format] || FORMATS.story
  const c = makeCanvas(width, height, CARD_FONT)
  if (!c) return null
  drawRecapCard(c.ctx, words, { width, height, colors: cardPalette(style, currentAccent()), rtl: isRtl() })
  return toPng(c.canvas)
}
