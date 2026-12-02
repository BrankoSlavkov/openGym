import type { Accessor, Setter } from 'solid-js'
import { SHARE_FORMATS, panBy, zoomTo } from '../lib/share-card.ts'
import type { Photo, Preference } from './share-workout.ts'

type Pan = { x: number; y: number; zoom: number }

export function createPhotoGestures(
  canvas: () => HTMLCanvasElement | undefined,
  pref: Accessor<Preference>,
  photo: Accessor<Photo | null>,
  pan: Accessor<Pan>,
  setPan: Setter<Pan>,
) {
  // Drag to move, pinch (or a wheel) to zoom. The photo follows the finger 1:1: a move on the
  // preview is scaled up to the card's own pixels.
  const pointers = new Map<number, { x: number; y: number }>()
  let pinch: { d: number; zoom: number } | null = null
  const canMove = () => pref().template === 'photo' && !!photo()
  const toCard = () => {
    const c = canvas()
    const r = c?.getBoundingClientRect()
    return c && r?.width ? c.width / r.width : 1
  }
  const onDown = (e: PointerEvent & { currentTarget: HTMLCanvasElement }) => {
    if (!canMove()) return
    e.currentTarget.setPointerCapture?.(e.pointerId)
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY })
    if (pointers.size === 2) {
      const [a, b] = [...pointers.values()]
      if (a && b) pinch = { d: Math.hypot(a.x - b.x, a.y - b.y) || 1, zoom: pan().zoom }
    }
  }
  const onMove = (e: PointerEvent & { currentTarget: HTMLCanvasElement }) => {
    const prev = pointers.get(e.pointerId)
    const picture = photo()
    if (!canMove() || !picture || !prev) return
    const next = { x: e.clientX, y: e.clientY }
    pointers.set(e.pointerId, next)
    const F = SHARE_FORMATS[pref().format]
    if (pointers.size >= 2 && pinch) {
      const [a, b] = [...pointers.values()]
      if (!a || !b) return
      const d = Math.hypot(a.x - b.x, a.y - b.y)
      const zoom = pinch.zoom * (d / pinch.d)
      setPan((p) => zoomTo(p, zoom))
      return
    }
    const k = toCard()
    setPan((p) =>
      panBy(p, (next.x - prev.x) * k, (next.y - prev.y) * k, picture.width, picture.height, F.width, F.height),
    )
  }
  const onUp = (e: PointerEvent & { currentTarget: HTMLCanvasElement }) => {
    pointers.delete(e.pointerId)
    if (pointers.size < 2) pinch = null
  }
  const onWheel = (e: WheelEvent) => {
    if (!canMove()) return
    setPan((p) => zoomTo(p, p.zoom * (e.deltaY < 0 ? 1.08 : 1 / 1.08)))
  }

  return { canMove, onDown, onMove, onUp, onWheel }
}
