import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { createCardSwipe, type CardSwipe, type CardSwipeState, type SwipeDirection } from './swipe-cards-core.ts'

export interface SwipeCardsProps extends CardSwipeState {
  children: ReactNode
  renderPreview: (direction: SwipeDirection) => ReactNode
}

// The gesture (where it may start, when it turns the card) is swipe-cards-core.ts, shared with the
// Solid SwipeCards.solid.tsx.
export default function SwipeCards({
  children,
  renderPreview,
  onNavigate,
  index,
  count,
  revision,
  timerKey,
  workKey,
}: SwipeCardsProps) {
  const surface = useRef<HTMLDivElement>(null)
  const card = useRef<HTMLDivElement>(null)
  const preview = useRef<HTMLDivElement>(null)
  const latest = useRef<CardSwipeState>({ onNavigate, index, count, revision, timerKey, workKey })
  latest.current = { onNavigate, index, count, revision, timerKey, workKey }
  const [direction, setDirection] = useState<SwipeDirection | null>(null)
  const held = useRef<CardSwipe | null>(null)
  const swipe = (held.current ??= createCardSwipe({
    surface: () => surface.current,
    card: () => card.current,
    preview: () => preview.current,
    state: () => latest.current,
    setDirection,
  }))

  useEffect(() => {
    swipe.reset()
    return swipe.cancelPending
  }, [revision, timerKey, workKey, index, count])

  useLayoutEffect(() => swipe.repaint(direction), [direction])

  useEffect(() => (surface.current ? swipe.attach(surface.current) : undefined), [])

  return (
    <div
      ref={surface}
      className="workout-swipe-surface workout-swipe-stack"
      data-testid="workout-swipe-surface"
      onPointerDown={swipe.onPointerDown}
      onPointerMove={swipe.onPointerMove}
      onPointerUp={(event) => swipe.finish(event)}
      onPointerCancel={(event) => swipe.finish(event, true)}
      onClickCapture={swipe.onClickCapture}
      onLostPointerCapture={swipe.onLostPointerCapture}
    >
      {direction != null && (
        <div ref={preview} className="workout-swipe-preview" aria-hidden="true" inert>
          {renderPreview(direction)}
        </div>
      )}
      <div ref={card} className="workout-swipe-card">
        {children}
      </div>
    </div>
  )
}
