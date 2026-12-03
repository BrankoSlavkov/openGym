/** @jsxImportSource @solidjs/web */
// The card a swipe slides in (WorkoutCards.solid.tsx): what the card itself will show, with its
// own wiring (no hold to start in the editor, the progression line in a session, a superset's
// Unpair, a lone exercise's "Make superset"), so nothing moves as it lands. It is drawn inert.
// It reads the session itself: SwipeCards calls it once per direction.
import { Show, createMemo } from 'solid-js'
import { stepUnitIndex } from '../../lib/supersetFlow.ts'
import type { SwipeDirection } from '../../components/swipe-cards-core.ts'
import type { BlockCallbacks } from '../workout-block-types.ts'
import ExerciseBlock from './ExerciseBlock.solid.tsx'
import SupersetCard from './SupersetCard.solid.tsx'
import type { WorkoutState } from './create-workout-state.solid.ts'
import { supersetTitle } from './workout-screen-core.ts'

export default function CardPreview(props: {
  w: WorkoutState
  direction: SwipeDirection
  pairAt: (first: number, second: number) => void
  unpairAt: (idx: number) => void
  blockProps: (at: number | (() => number)) => BlockCallbacks
}) {
  const w = props.w
  const adjacent = createMemo(
    () => w.units()[stepUnitIndex(w.entries(), w.units(), w.unitIdx(), props.direction, w.skipDone())] || [],
  )
  const head = createMemo(() => adjacent()[0])
  return (
    <Show when={head() !== undefined}>
      <Show
        when={adjacent().length > 1}
        fallback={
          <ExerciseBlock
            {...props.blockProps(() => head() ?? 0)}
            entryIdx={head() ?? 0}
            onPairPrev={(head() ?? 0) > 0 ? () => props.pairAt((head() ?? 0) - 1, head() ?? 0) : null}
            onPairNext={
              (head() ?? 0) < w.entries().length - 1 ? () => props.pairAt(head() ?? 0, (head() ?? 0) + 1) : null
            }
          />
        }
      >
        <SupersetCard
          unit={adjacent()}
          title={supersetTitle(w.entries(), adjacent())}
          onUnpair={() => props.unpairAt(head() ?? 0)}
          blockProps={props.blockProps}
          entries={w.entries}
        />
      </Show>
    </Show>
  )
}
