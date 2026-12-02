/** @jsxImportSource @solidjs/web */
// The workout's swipe between exercises (Cards and Focus), in Solid: the React SwipeCards.tsx's
// twin (migration-plan.md, D9), over the same gesture, swipe-cards-core.ts. Not drawn yet: the
// workout screen is React until E1 to E5, which hands this one its Solid cards.
import { createEffect, createMemo, createSignal, onSettled, Show, type Element as SolidElement } from 'solid-js'
import { sameItems } from '../solid/create-deps-memo.ts'
import { createCardSwipe, type CardSwipeState, type SwipeDirection } from './swipe-cards-core.ts'

export interface SwipeCardsProps extends CardSwipeState {
  children?: SolidElement
  /** The neighbour's card, called once per direction while a swipe shows it. */
  renderPreview: (direction: SwipeDirection) => SolidElement
}

export default function SwipeCards(props: SwipeCardsProps) {
  let surface: HTMLDivElement | null = null
  let card: HTMLDivElement | null = null
  let preview: HTMLDivElement | null = null
  const [direction, setDirection] = createSignal<SwipeDirection | null>(null)
  const swipe = createCardSwipe({
    surface: () => surface,
    card: () => card,
    preview: () => preview,
    state: () => props,
    setDirection,
  })

  // Any change under the finger drops the swipe, also one that is still settling.
  const under = createMemo(() => [props.revision, props.timerKey, props.workKey, props.index, props.count], {
    equals: sameItems,
  })
  createEffect(under, () => {
    swipe.reset()
    return swipe.cancelPending
  })
  createEffect(direction, (d) => swipe.repaint(d))

  onSettled(() => {
    const el = surface
    if (!el) return
    const detach = swipe.attach(el)
    // On the element in the capture phase: Solid's click handlers listen at the document, so none
    // of them hears a click stopped here.
    el.addEventListener('click', swipe.onClickCapture, true)
    return () => {
      detach()
      el.removeEventListener('click', swipe.onClickCapture, true)
    }
  })

  return (
    <div
      ref={(el) => {
        surface = el
      }}
      class="workout-swipe-surface workout-swipe-stack"
      data-testid="workout-swipe-surface"
      onPointerDown={swipe.onPointerDown}
      onPointerMove={swipe.onPointerMove}
      onPointerUp={(event) => swipe.finish(event)}
      onPointerCancel={(event) => swipe.finish(event, true)}
      onLostPointerCapture={swipe.onLostPointerCapture}
    >
      <Show when={direction()}>
        {(d) => (
          <div
            ref={(el) => {
              preview = el
            }}
            class="workout-swipe-preview"
            aria-hidden="true"
            inert
          >
            {props.renderPreview(d())}
          </div>
        )}
      </Show>
      <div
        ref={(el) => {
          card = el
        }}
        class="workout-swipe-card"
      >
        {props.children}
      </div>
    </div>
  )
}
