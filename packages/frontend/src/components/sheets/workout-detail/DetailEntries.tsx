/** @jsxImportSource @solidjs/web */
// A past workout's exercises. A combined session's entries carry a `rid`: they are grouped into
// per-routine sections in merge order, with each section's supersets paired inside it
// (sessionSections, which "Copy as text" reads the workout through too). A legacy single-routine
// workout (one routineIds, or no rid anywhere) renders flat. Exercises done as a superset stay
// together under a "Superset" label and one bar, the way the routine editor shows them (Discord).
// migration-plan.md, B5; was inside WorkoutDetailSheet.tsx.
import { createMemo, For, Show } from 'solid-js'
import { useStore } from '../../../store/useStore.ts'
import { fmtVol } from '../../../lib/format.ts'
import { workoutVolume, countsWarmups, sessionSections } from '../../../lib/history.ts'
import { glyphOf } from '../../../lib/glyphs.ts'
import { isWarmupRow } from '../../../lib/workout-model.ts'
import { entryTimes } from '../../../lib/exercise-time.ts'
import type { Workout, WorkoutEntry } from '../../../lib/domain-types.ts'
import Icon from '../../Icon.solid.tsx'
import DetailEntryRow from './DetailEntryRow.solid.tsx'

function EntryUnits(props: { w: Workout; units: number[][]; times: (number | undefined)[] }) {
  const row = (i: number) => {
    const e = (props.w.entries || [])[i]
    return e ? <DetailEntryRow w={props.w} e={e} took={props.times[i] ?? 0} /> : null
  }
  return (
    <For each={props.units}>
      {(unit) => (
        <Show when={unit.length >= 2} fallback={row(unit[0] ?? -1)}>
          <div class="wd-ss">
            <div class="ss-label">
              <Icon name="link" />
              Superset
            </div>
            <For each={unit}>{(i) => row(i)}</For>
          </div>
        </Show>
      )}
    </For>
  )
}

export default function DetailEntries(props: { w: Workout }) {
  const routines = useStore.select((s) => s.S.routines)
  const unit = useStore.select((s) => s.S.unit)
  const warmups = useStore.select((s) => countsWarmups(s.S))
  // How long each exercise took, from its ticks (lib/exercise-time.ts); none for a session logged without them.
  const times = createMemo(() => entryTimes(props.w))
  const groups = createMemo(() => sessionSections(props.w.entries))
  const grouped = () => {
    const g = groups()
    return g.length > 1 || !!(g[0] && g[0].rid && (props.w.routineIds || []).length > 1)
  }
  return (
    <Show when={grouped()} fallback={<EntryUnits w={props.w} units={groups()[0]?.units || []} times={times()} />}>
      <For each={groups()}>
        {(g) => {
          const items = g.items.map((i) => (props.w.entries || [])[i]).filter((e): e is WorkoutEntry => !!e)
          const setN = items.reduce((n, e) => n + (e.sets || []).filter((s) => s.done && !isWarmupRow(s)).length, 0)
          const r = () => (g.rid ? routines().find((x) => x.id === g.rid) : null)
          const vol = () => workoutVolume({ entries: items }, { warmups: warmups() })
          return (
            <div>
              <div
                class="row between"
                style={{ margin: '2px 0 8px', 'padding-bottom': '6px', 'border-bottom': '1px solid var(--sep)' }}
              >
                <div class="row" style={{ gap: '7px', 'font-weight': 600 }}>
                  <Show when={r()}>{(x) => <Icon name={glyphOf(x().emoji)} />}</Show>
                  {r() ? r()?.name : 'Freestyle'}
                </div>
                <div class="small dim">
                  {`${setN} sets`} · {fmtVol(vol(), unit())}
                </div>
              </div>
              <EntryUnits w={props.w} units={g.units} times={times()} />
            </div>
          )
        }}
      </For>
    </Show>
  )
}
