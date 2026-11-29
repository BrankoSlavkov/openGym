/** @jsxImportSource @solidjs/web */
// How long each exercise takes, on average a session, from when its sets were ticked
// (lib/exercise-time.ts): the rest before a set and the setup count, so it is what an exercise
// costs in a workout. Only workouts with tick times count; imported history has none.
import { createMemo, createSignal, For, Show } from 'solid-js'
import { componentStyles } from '../Stats.styles.ts'
import { sx } from '../../solid/sx.ts'
import { EXIDX } from '../../lib/exercises.ts'
import { fmtDur } from '../../lib/format.ts'
import { exerciseTimeRows } from '../../lib/exercise-time.ts'
import { exerciseNameFor, exerciseNameClass } from '../../lib/exercise-name.ts'
import { nameIn } from '../../lib/a11y-name.ts'
import { BarRow } from '../../components/StatBars.solid.tsx'
import { exerciseHistorySheet } from '../../components/sheets/solid-sheets-lazy.ts'
import { Button, Segmented } from '../../components/ui.solid.ts'
import type { ProfileState } from '../../store/useStore.ts'
import { createProfileView } from '../../solid/create-profile-view.ts'
import { STATS_FIELDS } from './stats-fields.ts'
import { RANGE_OPTIONS, rangeStart } from './shared.ts'

const TIME_ROWS = 6
const nameOf = (id: string) => {
  const ex = EXIDX[id]
  return ex ? exerciseNameFor(ex) : id
}

export default function ExerciseTimeCard(props: { S: ProfileState }) {
  const [win, setWin] = createSignal(90)
  const [all, setAll] = createSignal(false)
  const S = createProfileView(() => props.S, STATS_FIELDS.time)
  const rows = createMemo(() => exerciseTimeRows(S().workouts, rangeStart(win())))
  const shown = createMemo(() => (all() ? rows() : rows().slice(0, TIME_ROWS)))
  const max = () => rows()[0]?.avg ?? 0
  return (
    <div class="card" data-exercise-time="true">
      <h2>
        Time per exercise <span class="dim">· Average time a session, counted from when its sets were ticked.</span>
      </h2>
      <Segmented
        class="seg-range"
        of="Time per exercise"
        value={win()}
        onChange={(v) => {
          setWin(v)
          setAll(false)
        }}
        options={RANGE_OPTIONS}
      />
      <Show when={rows().length > 0} fallback={<div class="muted small">No timed sets in this period.</div>}>
        <div {...sx('sbar-list', componentStyles.sbarList)}>
          <For each={shown()} keyed={(r) => r.id}>
            {(r) => (
              <BarRow
                fill={max() ? r().avg / max() : 0}
                label={nameOf(r().id ?? '')}
                labelClass={exerciseNameClass(EXIDX[r().id ?? ''])}
                value={fmtDur(Math.max(r().avg, 60000))}
                onClick={() => exerciseHistorySheet(r().id ?? '')}
              />
            )}
          </For>
        </div>
      </Show>
      <Show when={rows().length > TIME_ROWS}>
        <Button
          class="sbar-more"
          trailingIcon={all() ? 'chevronUp' : 'chevronDown'}
          aria-expanded={all() ? 'true' : 'false'}
          aria-label={nameIn('Time per exercise', all() ? 'Show less' : 'Show more')}
          onClick={() => setAll((v) => !v)}
        >
          {all() ? 'Show less' : 'Show more'}
        </Button>
      </Show>
    </div>
  )
}
