/** @jsxImportSource @solidjs/web */
// The running workout (Workout.solid.tsx draws it while a session runs). What it reads is
// create-workout-state.solid.ts, what it does create-workout-actions.solid.ts, the callbacks each
// exercise gets workout-block-props.solid.ts. Cards and Focus show one unit at a time with Prev,
// Next and the swipe; List and Compact stack every unit so the whole session scrolls (Settings →
// During a workout → Workout view, overridable for this session from the header ⋯). Every set
// handler takes the entry index, so the layouts share one path for ticks, rest and auto-advance.
import { Show, untrack } from 'solid-js'
import WorkoutScrollAnchor from '../../components/WorkoutScrollAnchor.solid.tsx'
import Icon from '../../components/Icon.solid.tsx'
import type { ExerciseChip } from '../../lib/exercise-chips.ts'
import { createWorkoutState } from './create-workout-state.solid.ts'
import { createWorkoutActions } from './create-workout-actions.solid.ts'
import { createBlockProps } from './workout-block-props.solid.ts'
import { pickChip } from './pick-chip.ts'
import WorkoutHeader from './WorkoutHeader.solid.tsx'
import WorkoutNotices from './WorkoutNotices.solid.tsx'
import WorkoutList from './WorkoutList.solid.tsx'
import WorkoutCards from './WorkoutCards.solid.tsx'
import WorkoutFooter from './WorkoutFooter.solid.tsx'

export default function ActiveWorkout() {
  const w = createWorkoutState()
  const act = createWorkoutActions(w)
  const { blockProps, swapExercise } = createBlockProps(w, act)
  const onPickChip = (chip: ExerciseChip) =>
    pickChip(
      untrack(() => ({
        listMode: w.listMode(),
        cur: w.cur(),
        collapsed: w.collapsed(),
        setVisibleExercise: w.setVisibleExercise,
        setUnitOpen: w.setUnitOpen,
        scrollToUnit: w.scrollToUnit,
        listRef: w.listRef,
        update: w.update,
      })),
      chip,
    )
  return (
    <WorkoutScrollAnchor enabled={w.collapseOn()} collapsed={[...w.collapsed()].join(',')}>
      <WorkoutHeader w={w} act={act} onPickChip={onPickChip} />
      <WorkoutNotices w={w} act={act} />
      <Show
        when={w.entries().length > 0}
        fallback={
          <div class="empty">
            <div class="ico">
              <Icon name="shuffle" />
            </div>
            Freestyle workout. Add your first exercise and off you go.
          </div>
        }
      >
        <Show
          when={w.listMode()}
          fallback={
            <WorkoutCards
              w={w}
              onPickChip={onPickChip}
              navigateUnit={act.navigateUnit}
              pairAt={act.pairAt}
              unpairAt={act.unpairAt}
              selectFocusEntry={(idx) => act.navs().selectFocusEntry(idx)}
              advanceFocusUnit={() => act.navs().advanceFocusUnit()}
              blockProps={blockProps}
            />
          }
        >
          <WorkoutList
            w={w}
            focusUnit={act.focusUnit}
            pairAt={act.pairAt}
            unpairAt={act.unpairAt}
            blockProps={blockProps}
          />
        </Show>
      </Show>
      <WorkoutFooter w={w} act={act} swapExercise={swapExercise} />
    </WorkoutScrollAnchor>
  )
}
