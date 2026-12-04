/** @jsxImportSource @solidjs/web */
// The Cards and Focus layouts (ActiveWorkout.solid.tsx): one exercise or superset at a time, swiped
// between (SwipeCards). The card and Focus stay drawn between exercises and follow the current one,
// as React kept its components and handed them the new index.
import { Match, Show, Switch, merge } from 'solid-js'
import SwipeCards from '../../components/SwipeCards.solid.tsx'
import CircuitCard from '../../components/CircuitCard.solid.tsx'
import FocusView from '../FocusView.solid.tsx'
import type { FocusViewProps } from '../focus/focus-props.ts'
import type { BlockCallbacks } from '../workout-block-types.ts'
import ExerciseBlock from './ExerciseBlock.solid.tsx'
import SupersetCard from './SupersetCard.solid.tsx'
import CardPreview from './CardPreview.solid.tsx'
import WorkoutChipRow, { chipRowShown } from './WorkoutChipRow.solid.tsx'
import type { ExerciseChip } from '../../lib/exercise-chips.ts'
import type { WorkoutState } from './create-workout-state.solid.ts'
import { supersetTitle } from './workout-screen-core.ts'

export interface WorkoutCardsProps {
  w: WorkoutState
  /** A tap on a chip (pick-chip.ts). */
  onPickChip: (chip: ExerciseChip) => void
  navigateUnit: (direction: number) => void
  pairAt: (first: number, second: number) => void
  unpairAt: (idx: number) => void
  selectFocusEntry: (idx: number) => void
  advanceFocusUnit: () => void
  blockProps: (at: number | (() => number)) => BlockCallbacks
}

export default function WorkoutCards(props: WorkoutCardsProps) {
  const w = props.w
  const alone = () => !w.isSuperset()
  const onPairPrev = () => (alone() && w.cur() > 0 ? () => props.pairAt(w.cur() - 1, w.cur()) : null)
  const onPairNext = () =>
    alone() && w.cur() < w.entries().length - 1 ? () => props.pairAt(w.cur(), w.cur() + 1) : null
  const focusProps = merge(props.blockProps(w.cur), {
    get entryIdx() {
      return w.cur()
    },
    get unit() {
      return w.unit()
    },
    get pointerEpoch() {
      return w.pointerEpoch()
    },
    get onPairPrev() {
      return onPairPrev()
    },
    get onPairNext() {
      return onPairNext()
    },
    onSelectEntry: (idx: number) => props.selectFocusEntry(idx),
    onAdvanceUnit: () => props.advanceFocusUnit(),
    onUnpair: () => props.unpairAt(w.cur()),
  }) as FocusViewProps
  return (
    <>
      {/* The chips stand in for "Exercise 2 / 5": the number is on the current chip (#323). */}
      <Show
        when={chipRowShown(w)}
        fallback={
          <div class="muted small" style={{ 'margin-bottom': '6px' }}>
            {w.isSuperset()
              ? `Superset ${w.unitIdx() + 1} / ${w.units().length}`
              : `Exercise ${w.unitIdx() + 1} / ${w.units().length}`}
          </div>
        }
      >
        <WorkoutChipRow w={w} onPick={props.onPickChip} />
      </Show>
      {/* A circuit's clock: one tap opens the full-screen player. */}
      <CircuitCard unit={w.unit()} />
      <SwipeCards
        index={w.unitIdx()}
        count={w.units().length}
        revision={w.A()}
        timerKey={w.timerKey()}
        workKey={w.workKey()}
        onNavigate={props.navigateUnit}
        renderPreview={(direction) => (
          <CardPreview w={w} direction={direction} pairAt={props.pairAt} unpairAt={props.unpairAt} blockProps={props.blockProps} />
        )}
      >
        <Switch>
          <Match when={w.focusMode()}>
            <FocusView {...focusProps} />
          </Match>
          <Match when={w.isSuperset()}>
            <SupersetCard
              unit={w.unit()}
              title={supersetTitle(w.entries(), w.unit())}
              onUnpair={() => props.unpairAt(w.cur())}
              blockProps={props.blockProps}
              entries={w.entries}
              slots={w.slots}
            />
          </Match>
          <Match when={true}>
            <ExerciseBlock
              {...props.blockProps(w.cur)}
              entryIdx={w.cur()}
              onPairPrev={onPairPrev()}
              onPairNext={onPairNext()}
            />
          </Match>
        </Switch>
      </SwipeCards>
    </>
  )
}
