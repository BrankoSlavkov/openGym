// A story card as a picture to share (migration-plan.md, A6; moved from Wrapped.tsx): the card laid
// out by lib/wrapped-cards.ts on a 9:16 or 1:1 canvas, drawn on the device. Nothing is sent anywhere.
import type { AppState } from '../../lib/domain-types.ts'
import type { CardFormat, CardStyle } from '../../lib/card-draw.ts'
import { cardPalette } from '../../lib/card-draw.ts'
import { layoutWrappedCard, drawWrappedCard, type StoryCard } from '../../lib/wrapped-cards.ts'
import { makeCanvas, toPng, currentAccent, isRtl } from '../../lib/share-image.ts'
import { viewAspect, CARD_FONT } from '../../lib/workout-card.ts'

type Body = AppState['body']
type ImageOptions = { format: CardFormat; style: CardStyle; year: string; body?: Body }

/** A card's picture: the card laid out on a 9:16 or 1:1 canvas, PNG. */
export async function wrappedCardImage(card: StoryCard, { format, style, year, body = 'male' }: ImageOptions) {
  const colors = cardPalette(style, currentAccent())
  const geometry = card.map ? (await import('../../lib/body-geometry.ts')).default : null
  const shape = geometry && (geometry[body] || geometry.male)
  const probe = makeCanvas(1, 1, CARD_FONT)
  if (!probe) return null
  const layout = layoutWrappedCard(card, {
    measure: probe.measure,
    format,
    rtl: isRtl(),
    year,
    map: shape ? { aspect: viewAspect(shape.front) } : null,
  })
  const c = makeCanvas(layout.width, layout.height, CARD_FONT)
  if (!c) return null
  drawWrappedCard(c.ctx, layout, colors, shape && card.map ? { body: shape, levels: card.map } : null)
  return toPng(c.canvas)
}
