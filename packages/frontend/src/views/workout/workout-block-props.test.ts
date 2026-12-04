// @vitest-environment happy-dom
// A callback handed out for the current card keeps the exercise it was handed out for: a sheet
// opened on exercise A (an effort picker, a set or exercise menu) still writes to A after the
// rest runs out and the cards move on to B. A fresh read follows the card.
import { describe, expect, it, vi } from 'vite-plus/test'
import { createRoot, createSignal, flush } from 'solid-js'
import { createBlockProps } from './workout-block-props.solid.ts'
import type { WorkoutState } from './create-workout-state.solid.ts'
import type { WorkoutActions } from './create-workout-actions.solid.ts'

function setup() {
  const [cur, setCur] = createSignal(0)
  const A = () => ({ entries: [{ sets: [] }, { sets: [] }] })
  const w = {
    A,
    editing: () => false,
    S: () => ({}),
    working: () => false,
    focusMode: () => false,
    focusPointerEpoch: { current: 0 },
    cur,
  } as unknown as WorkoutState
  const act = {
    setField: vi.fn(),
    toggleAt: vi.fn(),
    openExerciseRest: vi.fn(),
    remove: () => ({ confirmRemoveExercise: vi.fn() }),
    routine: () => ({ keepWarmupsFor: () => null, routineKeepsOut: () => true, routineUpdateFor: () => null }),
  } as unknown as WorkoutActions
  let blockProps!: ReturnType<typeof createBlockProps>['blockProps']
  const dispose = createRoot((d) => {
    blockProps = createBlockProps(w, act).blockProps
    return d
  })
  return { cur, setCur, act: act as unknown as Record<string, ReturnType<typeof vi.fn>>, blockProps, dispose }
}

describe('blockProps for the current card', () => {
  it('a callback read before the card moves still acts on its own exercise', () => {
    const { cur, setCur, act, blockProps, dispose } = setup()
    const props = blockProps(cur)
    // The effort picker opened on exercise 0 holds these.
    const onField = props.onField
    const onToggle = props.onToggle
    const onRest = props.onRest
    setCur(1) // the rest ran out: auto-advance moved the cards on
    flush()
    onField(2, 'rpe', 8)
    onToggle(2)
    onRest?.()
    expect(act.setField).toHaveBeenCalledWith(0, 2, 'rpe', 8)
    expect(act.toggleAt).toHaveBeenCalledWith(0, 2, undefined, undefined)
    expect(act.openExerciseRest).toHaveBeenCalledWith(0)
    // Read again, they follow the card.
    props.onField(1, 'rpe', 7)
    expect(act.setField).toHaveBeenLastCalledWith(1, 1, 'rpe', 7)
    dispose()
  })

  it('spreading the props (Focus takes them once per tap) keeps the exercise of that tap', () => {
    const { cur, setCur, act, blockProps, dispose } = setup()
    const tap = { ...blockProps(cur) }
    setCur(1)
    flush()
    tap.onField(0, 'rir', 2)
    expect(act.setField).toHaveBeenCalledWith(0, 0, 'rir', 2)
    dispose()
  })

  it('a fixed index stays on its exercise', () => {
    const { act, blockProps, dispose } = setup()
    blockProps(1).onToggle(0)
    expect(act.toggleAt).toHaveBeenCalledWith(1, 0, undefined, undefined)
    dispose()
  })
})
