/** @jsxImportSource @solidjs/web */
// The List and Compact layouts (ActiveWorkout.solid.tsx): every exercise of the session, one under
// another. Units are keyed by their entry indexes, as React's were.
import { For, Show, createMemo, onCleanup, untrack } from 'solid-js'
import { sx } from '../../solid/sx.ts'
import { styles } from '../Workout.styles.ts'
import { exOr } from '../../lib/exercises.ts'
import { exerciseNameFor, exerciseNameClass } from '../../lib/exercise-name.ts'
import { nameIn } from '../../lib/a11y-name.ts'
import CircuitCard from '../../components/CircuitCard.solid.tsx'
import Icon from '../../components/Icon.solid.tsx'
import type { BlockCallbacks } from '../workout-block-types.ts'
import ExerciseBlock from './ExerciseBlock.solid.tsx'
import SupersetCard from './SupersetCard.solid.tsx'
import type { WorkoutState } from './create-workout-state.solid.ts'
import { supersetTitle } from './workout-screen-core.ts'

export interface WorkoutListProps {
  w: WorkoutState
  focusUnit: (firstIdx: number) => void
  pairAt: (first: number, second: number) => void
  unpairAt: (idx: number) => void
  blockProps: (idx: number) => BlockCallbacks
}

function ListUnit(props: { list: WorkoutListProps; u: number[]; ui: number }) {
  const w = () => props.list.w
  const key = () => props.u.join('-')
  const head = () => props.u[0] ?? 0 // a unit always has a first exercise (supersetUnits)
  const multi = () => props.u.length > 1
  const isCur = createMemo(() => props.u.includes(w().cur()))
  const isCollapsed = createMemo(() => w().collapsed().has(key()))
  const label = () =>
    multi() ? `Superset ${props.ui + 1} / ${w().units().length}` : `Exercise ${props.ui + 1} / ${w().units().length}`
  // Finished and tapped open again: it says it can fold back, and does on a tap.
  const reopened = () =>
    w().collapseOn() && !isCur() && !isCollapsed() && w().opened().has(key()) && w().finished(props.u)
  const entryAt = (idx: number) => w().entries()[idx]
  return (
    <section class={'wl-unit' + (isCur() ? ' cur' : '')} data-exidx={props.u[0]} data-unit-key={key()}>
      <div {...sx('wl-hd', styles.wlHd)}>
        <span class="muted small">{label()}</span>
        <span class="row" style={{ gap: '6px' }}>
          {/* One of each per exercise down the list, so each says which (P4). */}
          <Show when={reopened()}>
            <button
              class="chip"
              aria-expanded="true"
              aria-controls={'workout-unit-' + key()}
              aria-label={nameIn(label(), 'Fold away')}
              onClick={() => w().setUnitOpen(key(), false)}
            >
              Fold away
            </button>
          </Show>
          <Show
            when={isCur()}
            fallback={
              <button
                class="chip"
                aria-label={nameIn(label(), 'Set current')}
                onClick={() => props.list.focusUnit(head())}
              >
                Set current
              </button>
            }
          >
            <span class="tag acc">Current</span>
          </Show>
        </span>
      </div>
      <div id={'workout-unit-' + key()}>
        <Show when={!isCollapsed()}>
          <CircuitCard unit={props.u} />
        </Show>
        {/* One line per exercise, and the line is the way back in: a tap opens the sets again to
            fix a number, without making it the current exercise. */}
        <Show
          when={!isCollapsed()}
          fallback={
            <button
              type="button"
              class="wl-summary"
              aria-expanded="false"
              title="Show the sets"
              onClick={() => w().setUnitOpen(key(), true)}
            >
              <For each={props.u}>
                {(idx) => (
                  <span class="row between" style={{ gap: '8px' }}>
                    <span class={exerciseNameClass(exOr(entryAt(idx)?.id ?? ''))} style={{ 'font-weight': 600 }}>
                      {exerciseNameFor(exOr(entryAt(idx)?.id ?? ''))}
                    </span>
                    <span class="tag acc nocap">
                      <Icon name="check" />
                      {`${entryAt(idx)?.sets?.length ?? 0} sets`}
                    </span>
                  </span>
                )}
              </For>
            </button>
          }
        >
          <Show
            when={multi()}
            fallback={
              <ExerciseBlock
                {...props.list.blockProps(head())}
                entryIdx={head()}
                dense={w().dense()}
                listed
                onPairPrev={head() > 0 ? () => props.list.pairAt(head() - 1, head()) : null}
                onPairNext={
                  head() < w().entries().length - 1 ? () => props.list.pairAt(head(), head() + 1) : null
                }
              />
            }
          >
            <SupersetCard
              unit={props.u}
              title={supersetTitle(w().entries(), props.u)}
              onUnpair={() => props.list.unpairAt(head())}
              unpairLabel={nameIn(`Superset ${props.ui + 1} / ${w().units().length}`, 'Unpair')}
              dense={w().dense()}
              blockProps={props.list.blockProps}
              entries={w().entries}
              slots={w().slots}
            />
          </Show>
        </Show>
      </div>
    </section>
  )
}

export default function WorkoutList(props: WorkoutListProps) {
  // React set the ref back to null as the list went (a switch to Cards).
  onCleanup(() => untrack(() => (props.w.listRef.current = null)))
  return (
    <div class="workout-list" data-testid="workout-list" ref={(el) => (props.w.listRef.current = el)}>
      <For each={props.w.units()} keyed={(u) => u.join('-')}>
        {(u, ui) => <ListUnit list={props} u={u()} ui={ui()} />}
      </For>
    </div>
  )
}
