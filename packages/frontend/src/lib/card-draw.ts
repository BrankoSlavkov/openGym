// What every shared picture of openGym has in common: the two formats, the light and dark looks
// and the logo in the corner. Pure drawing, no DOM: the workout card (lib/workout-card.js, after a
// workout and in History) and Your year (lib/wrapped-cards.js) both paint with it, and
// lib/share-image.js gets the picture out of the app. No exercise picture or clip is ever drawn
// on a card (the licence keeps those inside the app, NOTICE.md).

import { inkIn } from './accent.ts'

// 9:16 for Stories and Reels, 1:1 for a feed or a chat.
export const FORMATS = { story: { width: 1080, height: 1920 }, square: { width: 1080, height: 1080 } }
export type CardFormat = keyof typeof FORMATS
export const FORMAT_IDS: CardFormat[] = ['story', 'square']
export const STYLE_IDS = ['dark', 'light'] as const
export type CardStyle = (typeof STYLE_IDS)[number]
const SITE = 'opengym.ch'

/**
 * The colours of a card, the app's own (index.css) in a fixed light or dark look, whatever the
 * app shows right now. `acc` is the accent, as a hex or rgb colour; on light paper a bright accent
 * is too faint to read as text, so text in the accent (`accText`) is the accent darkened there.
 */
// "#rgb", "#rrggbb", "rgb(…)" or "rgba(…)" as [r, g, b, a]; null for anything else.
export function parseColor(value: unknown): [number, number, number, number] | null {
  const s = String(value || '').trim()
  let m = s.match(/^#([0-9a-f]{3,8})$/i)
  if (m?.[1]) {
    let h: string = m[1]
    if (h.length === 3 || h.length === 4)
      h = Array.from(h)
        .map((c) => c + c)
        .join('')
    if (h.length !== 6 && h.length !== 8) return null
    const n = (i: number) => parseInt(h.slice(i, i + 2), 16)
    return [n(0), n(2), n(4), h.length === 8 ? n(6) / 255 : 1]
  }
  m = s.match(/^rgba?\(([^)]+)\)$/i)
  if (!m?.[1]) return null
  const parts = m[1]
    .split(/[\s,/]+/)
    .filter(Boolean)
    .map((p) => (p.endsWith('%') ? parseFloat(p) / 100 : parseFloat(p)))
  if (parts.length < 3 || parts.some(Number.isNaN)) return null
  const [r, g, b, a = 1] = parts
  return r === undefined || g === undefined || b === undefined ? null : [r, g, b, a]
}
// CSS color-mix(in srgb, a p%, b): p of `a` over the rest of `b`, as an rgb() string. A canvas
// is handed plain rgb for consistent results across browsers.
export function mixColor(a: string, b: string, p: number) {
  const x = parseColor(a)
  const y = parseColor(b)
  if (!x || !y) return x ? a : b
  const ch = (i: 0 | 1 | 2) => Math.round(x[i] * p + y[i] * (1 - p))
  return `rgb(${ch(0)}, ${ch(1)}, ${ch(2)})`
}

// The accent as words on a light card: the accent darkened by 38 %, as before, while that reads at
// 4.5:1 on the card's page and tiles; a lighter accent (the brand's #a3e635, a yellow, a pastel of
// the user's own) keeps going down its own hue until it does (lib/accent.ts inkIn, 1.4.5).
export function accTextOnLight(a: string) {
  const mixed = mixColor(a, '#000000', 0.62)
  if (contrast(mixed, '#f2f2f7') >= 4.5 && contrast(mixed, '#ffffff') >= 4.5) return mixed
  const p = parseColor(a)
  const hex = p ? '#' + [p[0], p[1], p[2]].map((v) => Math.round(v).toString(16).padStart(2, '0')).join('') : null
  return hex ? inkIn(hex, 'light') : mixed
}

export function cardPalette(style: CardStyle, acc = BRAND.green) {
  const light = style === 'light'
  const a = parseColor(acc) ? acc : BRAND.green
  return light
    ? {
        bg: '#f2f2f7',
        surface: '#ffffff',
        tile: '#f2f2f7',
        label: '#000000',
        label2: '#6c6c70',
        acc: a,
        accText: accTextOnLight(a),
        sep: '#e5e5ea',
        light: true,
      }
    : {
        bg: '#000000',
        surface: '#1c1c1e',
        tile: '#2c2c2e',
        label: '#ffffff',
        label2: '#98989f',
        acc: a,
        accText: a,
        sep: '#38383a',
        light: false,
      }
}

export type CardPalette = ReturnType<typeof cardPalette>

// The brand mark (assets/logo/opengym-mark.svg) on its own 352×174 grid, centred on 0,0. Square
// corners and these exact proportions: the logo is not ours to restyle per card.
const MARK = [
  [-176, -14, 352, 28],
  [-176, -57, 36, 114],
  [-125, -87, 47, 174],
  [78, -87, 47, 174],
  [140, -57, 36, 114],
] as const
const MARK_ASPECT = 352 / 174
export const BRAND = { green: '#a3e635', ink: '#0c0e12', light: '#eef1f6', dark: '#12151b' }

/** The logo mark, `h` high, its left edge at x, centred on y. */
function drawMark(ctx: CanvasRenderingContext2D, x: number, y: number, h: number, color = BRAND.green) {
  const s = h / 174
  ctx.save()
  ctx.translate(x + 176 * s, y)
  ctx.scale(s, s)
  ctx.fillStyle = color
  for (const [rx, ry, rw, rh] of MARK) ctx.fillRect(rx, ry, rw, rh)
  ctx.restore()
}

// WCAG contrast between two colours, 1 to 21.
function contrast(a: string, b: string) {
  const L = (c: string) => {
    const [r, g, bl] = parseColor(c) || [0, 0, 0]
    const channel = (v: number) => {
      const x = v / 255
      return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4
    }
    return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(bl)
  }
  const first = L(a)
  const second = L(b)
  return (Math.max(first, second) + 0.05) / (Math.min(first, second) + 0.05)
}

/**
 * On a coloured card where the brand green can't be seen (a green or yellow one), the logo sits on
 * its own dark badge. White and pale grey paper keep the official light logo, as in assets/logo.
 */
function brandNeedsBadge(bg: string) {
  const c = parseColor(bg || '#000') || [0, 0, 0]
  const [mx, mn] = [Math.max(c[0], c[1], c[2]), Math.min(c[0], c[1], c[2])]
  const sat = mx ? (mx - mn) / mx : 0
  return sat > 0.2 && contrast(BRAND.green, bg) < 2.2
}

/**
 * The footer every card ends with: the official lockup (brand-green mark, "open" plus "Gym" in
 * brand green, as in assets/logo) and the site at the other end. `y` is the text's baseline.
 * Drawn left to right whatever the language: it is a logo, and a logo does not mirror.
 */
// `badge`: the lockup on its dark badge whatever the paper, for a card that has no paper of its
// own: a photo behind it, or a see-through PNG laid over one later (beta 11-08: the logo
// on a photo read as see-through). The badge is solid BRAND.ink, never a tint.
export function drawBrand(
  ctx: CanvasRenderingContext2D,
  {
    x,
    y,
    width,
    colors,
    family,
    size = 40,
    badge: forceBadge = false,
  }: {
    x: number
    y: number
    width: number
    colors: Pick<CardPalette, 'light' | 'label2'> & { bg: string | null }
    family: string
    size?: number
    badge?: boolean
  },
) {
  // Proportions of assets/logo/opengym-logo-dark.svg: the mark 1.07× the type, a gap of 0.2×.
  const markH = size * 1.07
  const gap = size * 0.2
  const badge = forceBadge || !colors.bg || brandNeedsBadge(colors.bg)
  const onDark = badge || !colors.light
  ctx.direction = 'ltr'
  ctx.textAlign = 'left'
  ctx.font = `700 ${size}px ${family}`
  if ('letterSpacing' in ctx) ctx.letterSpacing = `${(-size * 0.036).toFixed(2)}px`
  const textW = ctx.measureText('RepLedger').width
  const lockW = markH * MARK_ASPECT + gap + textW
  let lx = x
  if (badge) {
    const padX = size * 0.5,
      padY = size * 0.28
    ctx.fillStyle = BRAND.ink
    roundRect(ctx, x, y - size * 0.36 - markH / 2 - padY, lockW + padX * 2, markH + padY * 2, (markH + padY * 2) / 2)
    ctx.fill()
    lx = x + padX
  }
  drawMark(ctx, lx, y - size * 0.36, markH, BRAND.green)
  let tx = lx + markH * MARK_ASPECT + gap
  ctx.fillStyle = onDark ? BRAND.light : BRAND.dark
  ctx.fillText('Rep', tx, y)
  tx += ctx.measureText('Rep').width
  ctx.fillStyle = BRAND.green
  ctx.fillText('Ledger', tx, y)
  if ('letterSpacing' in ctx) ctx.letterSpacing = '0px'
  ctx.font = `600 ${Math.round(size * 0.72)}px ${family}`
  ctx.fillStyle = colors.label2
  ctx.textAlign = 'right'
  ctx.fillText(SITE, x + width, y)
  ctx.textAlign = 'left'
}

/** The box the lockup's badge covers for a baseline at `y` and type `size` (as drawBrand draws
 *  it), so layouts can keep everything else clear of it. Its width is an estimate (no canvas). */
export function brandBadgeBox(x: number, y: number, size = 40) {
  const markH = size * 1.07,
    padY = size * 0.28
  const top = y - size * 0.36 - markH / 2 - padY
  return { x, y: top, w: markH * MARK_ASPECT + size * 0.2 + size * 3.6 + size, h: markH + padY * 2 }
}

export function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  const rr = Math.max(0, Math.min(r, Math.abs(w) / 2, Math.abs(h) / 2))
  ctx.beginPath()
  ctx.moveTo(x + rr, y)
  ctx.arcTo(x + w, y, x + w, y + h, rr)
  ctx.arcTo(x + w, y + h, x, y + h, rr)
  ctx.arcTo(x, y + h, x, y, rr)
  ctx.arcTo(x, y, x + w, y, rr)
  ctx.closePath()
}
